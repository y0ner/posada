import { Request, Response } from "express";
import { Op } from "sequelize";
import { z } from "zod";
import { sequelize } from "../database/db";
import { ESTADOS_RESERVA, puedeTransicionar } from "../domain/reservas";
import { conflicto, noEncontrado, solicitudInvalida } from "../http/errores";
import { esAdmin, hotelActivo, puedeVerHotel, usuarioDe } from "../http/sesion";
import { validar } from "../http/validar";
import { Checkin } from "../models/Checkin";
import { Checkout } from "../models/Checkout";
import { Client } from "../models/Client";
import { Payment } from "../models/Payment";
import { Reservation } from "../models/Reservation";
import { ReservationService } from "../models/ReservationService";
import { Room } from "../models/Room";
import { RoomType } from "../models/RoomType";
import {
  calcularMontosDeReserva,
  cargarReservaConRelaciones,
  cotizarReserva,
  fechaHoraOpcionalSchema,
  fechaYmdSchema,
  habitacionesDisponibles,
  leerIdParam,
  obtenerReservaAutorizada,
  serializarReserva,
  validarYCotizarEstancia,
} from "../services/reservas";

const listarReservasQuerySchema = z
  .object({
    status: z.enum(ESTADOS_RESERVA).optional(),
    from: fechaYmdSchema.optional(),
    to: fechaYmdSchema.optional(),
    client_id: z.coerce.number().int().positive("client_id inválido").optional(),
    room_id: z.coerce.number().int().positive("room_id inválido").optional(),
  })
  .superRefine((data, ctx) => {
    if (data.from && data.to && data.to < data.from) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: "La fecha final debe ser mayor o igual a la inicial",
      });
    }
  });

const quoteQuerySchema = z
  .object({
    room_id: z.coerce.number().int().positive("room_id debe ser un entero positivo"),
    start_date: fechaYmdSchema,
    end_date: fechaYmdSchema,
    number_of_guests: z.coerce
      .number()
      .int()
      .min(1, "Debe haber al menos 1 huésped"),
    exclude_id: z.coerce.number().int().positive("exclude_id inválido").optional(),
  })
  .superRefine((data, ctx) => {
    if (data.end_date <= data.start_date) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "La fecha de salida debe ser posterior a la de llegada",
      });
    }
  });

const availabilityQuerySchema = z
  .object({
    start_date: fechaYmdSchema,
    end_date: fechaYmdSchema,
    number_of_guests: z.coerce
      .number()
      .int()
      .min(1, "Debe haber al menos 1 huésped")
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.end_date <= data.start_date) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "La fecha de salida debe ser posterior a la de llegada",
      });
    }
  });

const crearReservaSchema = z
  .object({
    client_id: z.number().int().positive("client_id debe ser un entero positivo"),
    room_id: z.number().int().positive("room_id debe ser un entero positivo"),
    start_date: fechaYmdSchema,
    end_date: fechaYmdSchema,
    number_of_guests: z.number().int().min(1, "Debe haber al menos 1 huésped"),
    status: z.enum(["PENDING", "CONFIRMED"]).optional(),
    notes: z.string().nullable().optional(),
    hotel_id: z.number().int().positive().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.end_date <= data.start_date) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "La fecha de salida debe ser posterior a la de llegada",
      });
    }
  });

const editarReservaSchema = z
  .object({
    client_id: z
      .number()
      .int()
      .positive("client_id debe ser un entero positivo")
      .optional(),
    room_id: z
      .number()
      .int()
      .positive("room_id debe ser un entero positivo")
      .optional(),
    start_date: fechaYmdSchema.optional(),
    end_date: fechaYmdSchema.optional(),
    number_of_guests: z.number().int().min(1, "Debe haber al menos 1 huésped").optional(),
    notes: z.string().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.start_date && data.end_date && data.end_date <= data.start_date) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "La fecha de salida debe ser posterior a la de llegada",
      });
    }
  });

const registroEstanciaSchema = z.object({
  time: fechaHoraOpcionalSchema.optional(),
  observation: z.string().nullable().optional(),
});

export class ReservationController {
  public async getAllReservations(req: Request, res: Response) {
    const filtros = validar(listarReservasQuerySchema, req.query);
    const hotelId = hotelActivo(req);

    const where: Record<string, unknown> = {
      hotel_id: hotelId,
      status: filtros.status ?? { [Op.ne]: "CANCELLED" },
    };

    if (filtros.client_id !== undefined) {
      where.client_id = filtros.client_id;
    }
    if (filtros.room_id !== undefined) {
      where.room_id = filtros.room_id;
    }
    if (filtros.from) {
      where.end_date = { [Op.gte]: filtros.from };
    }
    if (filtros.to) {
      where.start_date = { [Op.lte]: filtros.to };
    }

    const reservations = await Reservation.findAll({
      where,
      include: [
        { model: Client },
        { model: Room, include: [{ model: RoomType }] },
        { model: ReservationService, where: { status: "ACTIVE" }, required: false },
        { model: Payment },
      ],
      order: [
        ["start_date", "ASC"],
        ["id", "DESC"],
      ],
    });

    res.status(200).json(reservations.map((r) => serializarReserva(r, { detalle: false })));
  }

  public async getReservationById(req: Request, res: Response) {
    const id = leerIdParam(req.params.id);
    const reservation = await cargarReservaConRelaciones(id, { detalle: true });
    if (!reservation || !puedeVerHotel(req, reservation.hotel_id)) {
      throw noEncontrado("Reserva");
    }

    res.status(200).json(serializarReserva(reservation, { detalle: true }));
  }

  public async quoteReservation(req: Request, res: Response) {
    const query = validar(quoteQuerySchema, req.query);
    const resultado = await cotizarReserva({
      roomId: query.room_id,
      startDate: query.start_date,
      endDate: query.end_date,
      guests: query.number_of_guests,
      excludeId: query.exclude_id,
      hotelIdPermitido: esAdmin(req) ? null : usuarioDe(req).hotel_id,
    });

    res.status(200).json(resultado);
  }

  public async checkAvailability(req: Request, res: Response) {
    const query = validar(availabilityQuerySchema, req.query);
    const disponibles = await habitacionesDisponibles({
      hotelId: hotelActivo(req),
      startDate: query.start_date,
      endDate: query.end_date,
      guests: query.number_of_guests,
    });

    res.status(200).json(disponibles);
  }

  public async createReservation(req: Request, res: Response) {
    const datos = validar(crearReservaSchema, req.body);

    if (
      datos.hotel_id !== undefined &&
      !esAdmin(req) &&
      datos.hotel_id !== usuarioDe(req).hotel_id
    ) {
      throw noEncontrado("Habitación");
    }

    const creada = await sequelize.transaction(async (transaction) => {
      const estancia = await validarYCotizarEstancia({
        req,
        hotelIdEsperado: datos.hotel_id,
        clientId: datos.client_id,
        roomId: datos.room_id,
        startDate: datos.start_date,
        endDate: datos.end_date,
        guests: datos.number_of_guests,
        transaction,
      });

      const nueva = await Reservation.create(
        {
          client_id: datos.client_id,
          room_id: datos.room_id,
          start_date: datos.start_date,
          end_date: datos.end_date,
          number_of_guests: datos.number_of_guests,
          room_amount: estancia.room_amount,
          rate_id: estancia.rate_id,
          hotel_id: estancia.hotelId,
          reservation_date: new Date(),
          status: datos.status ?? "PENDING",
          notes: datos.notes ?? null,
        },
        { transaction },
      );

      return cargarReservaConRelaciones(nueva.id, { detalle: false, transaction });
    });

    res.status(201).json(serializarReserva(creada!, { detalle: false }));
  }

  public async updateReservation(req: Request, res: Response) {
    const id = leerIdParam(req.params.id);
    const datos = validar(editarReservaSchema, req.body);

    const actualizada = await sequelize.transaction(async (transaction) => {
      const reserva = await obtenerReservaAutorizada(id, req, { transaction });
      if (reserva.status !== "PENDING" && reserva.status !== "CONFIRMED") {
        throw conflicto("Solo se pueden editar reservas en estado PENDING o CONFIRMED");
      }

      const clientId = datos.client_id ?? reserva.client_id;
      const roomId = datos.room_id ?? reserva.room_id;
      const startDate = datos.start_date ?? reserva.start_date;
      const endDate = datos.end_date ?? reserva.end_date;
      const guests = datos.number_of_guests ?? reserva.number_of_guests;
      const notes = datos.notes !== undefined ? datos.notes : reserva.notes;

      if (endDate <= startDate) {
        throw solicitudInvalida("La fecha de salida debe ser posterior a la de llegada", {
          end_date: "Debe ser posterior a start_date",
        });
      }

      const estancia = await validarYCotizarEstancia({
        req,
        hotelIdEsperado: reserva.hotel_id,
        clientId,
        roomId,
        startDate,
        endDate,
        guests,
        excludeId: reserva.id,
        verificarClienteActivo: datos.client_id !== undefined,
        transaction,
      });

      await reserva.update(
        {
          client_id: clientId,
          room_id: roomId,
          start_date: startDate,
          end_date: endDate,
          number_of_guests: guests,
          notes,
          room_amount: estancia.room_amount,
          rate_id: estancia.rate_id,
        },
        { transaction },
      );

      return cargarReservaConRelaciones(reserva.id, { detalle: false, transaction });
    });

    res.status(200).json(serializarReserva(actualizada!, { detalle: false }));
  }

  public async confirmReservation(req: Request, res: Response) {
    const id = leerIdParam(req.params.id);

    const confirmada = await sequelize.transaction(async (transaction) => {
      const reserva = await obtenerReservaAutorizada(id, req, { transaction });
      if (!puedeTransicionar(reserva.status, "CONFIRMED")) {
        throw conflicto(`No se puede confirmar una reserva en estado ${reserva.status}`);
      }
      await reserva.update({ status: "CONFIRMED" }, { transaction });
      return cargarReservaConRelaciones(reserva.id, { detalle: false, transaction });
    });

    res.status(200).json(serializarReserva(confirmada!, { detalle: false }));
  }

  public async cancelReservation(req: Request, res: Response) {
    const id = leerIdParam(req.params.id);

    const cancelada = await sequelize.transaction(async (transaction) => {
      const reserva = await obtenerReservaAutorizada(id, req, { transaction });
      if (!puedeTransicionar(reserva.status, "CANCELLED")) {
        throw conflicto(`No se puede cancelar una reserva en estado ${reserva.status}`);
      }

      const pagosActivos = await Payment.count({
        where: { reservation_id: reserva.id, status: "ACTIVE" },
        transaction,
      });
      if (pagosActivos > 0) {
        throw conflicto("No se puede cancelar una reserva con pagos activos");
      }

      await reserva.update({ status: "CANCELLED" }, { transaction });
      return cargarReservaConRelaciones(reserva.id, { detalle: false, transaction });
    });

    res.status(200).json(serializarReserva(cancelada!, { detalle: false }));
  }

  public async checkInReservation(req: Request, res: Response) {
    const id = leerIdParam(req.params.id);
    const datos = validar(registroEstanciaSchema, req.body ?? {});
    const hora = datos.time ?? new Date();

    const checkin = await sequelize.transaction(async (transaction) => {
      const reserva = await obtenerReservaAutorizada(id, req, { transaction });
      if (!puedeTransicionar(reserva.status, "CHECKED_IN")) {
        throw conflicto(`No se puede hacer check-in desde estado ${reserva.status}`);
      }

      const existente = await Checkin.findOne({
        where: { reservation_id: reserva.id },
        transaction,
      });
      if (existente) {
        throw conflicto("La reserva ya tiene un check-in registrado");
      }

      const creado = await Checkin.create(
        {
          reservation_id: reserva.id,
          time: hora,
          observation: datos.observation ?? null,
        },
        { transaction },
      );

      await reserva.update(
        {
          status: "CHECKED_IN",
          checkin_date: hora,
        },
        { transaction },
      );

      return creado;
    });

    res.status(201).json(checkin);
  }

  public async checkOutReservation(req: Request, res: Response) {
    const id = leerIdParam(req.params.id);
    const datos = validar(registroEstanciaSchema, req.body ?? {});
    const hora = datos.time ?? new Date();

    const checkout = await sequelize.transaction(async (transaction) => {
      const reserva = await obtenerReservaAutorizada(id, req, {
        conMontos: true,
        transaction,
      });
      if (!puedeTransicionar(reserva.status, "CHECKED_OUT")) {
        throw conflicto(`No se puede hacer check-out desde estado ${reserva.status}`);
      }

      const existente = await Checkout.findOne({
        where: { reservation_id: reserva.id },
        transaction,
      });
      if (existente) {
        throw conflicto("La reserva ya tiene un check-out registrado");
      }

      const montos = calcularMontosDeReserva(reserva);
      if (montos.balance > 0) {
        throw conflicto(`Saldo pendiente: ${montos.balance}`);
      }

      const creado = await Checkout.create(
        {
          reservation_id: reserva.id,
          time: hora,
          observation: datos.observation ?? null,
        },
        { transaction },
      );

      await reserva.update(
        {
          status: "CHECKED_OUT",
          checkout_date: hora,
        },
        { transaction },
      );

      return creado;
    });

    res.status(201).json(checkout);
  }
}
