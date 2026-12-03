import { Request, Response } from "express";
import { Transaction } from "sequelize";
import { z } from "zod";
import { sequelize } from "../database/db";
import { METODOS_PAGO, redondear } from "../domain/reservas";
import { conflicto, noEncontrado, solicitudInvalida } from "../http/errores";
import { hotelActivo, puedeVerHotel } from "../http/sesion";
import { validar } from "../http/validar";
import { Payment } from "../models/Payment";
import { Reservation } from "../models/Reservation";
import {
  calcularMontosDeReserva,
  construirFiltroFechaHora,
  fechaHoraOpcionalSchema,
  leerIdParam,
  obtenerReservaAutorizada,
  serializarPago,
} from "../services/reservas";

const listarPagosQuerySchema = z.object({
  reservation_id: z.coerce.number().int().positive("reservation_id inválido").optional(),
  from: z.string().trim().min(1).optional(),
  to: z.string().trim().min(1).optional(),
  status: z.enum(["ACTIVE", "CANCELLED"]).optional(),
});

const crearPagoSchema = z.object({
  reservation_id: z
    .number()
    .int()
    .positive("reservation_id debe ser un entero positivo"),
  amount: z.number().finite("Monto inválido").positive("El monto debe ser mayor a 0"),
  method: z.enum(METODOS_PAGO),
  reference: z.string().nullable().optional(),
  payment_date: fechaHoraOpcionalSchema.optional(),
});

async function obtenerPagoAutorizado(
  id: number,
  req: Request,
  transaction?: Transaction,
): Promise<Payment> {
  const payment = await Payment.findByPk(id, {
    include: [
      {
        model: Reservation,
        attributes: ["id", "hotel_id", "client_id", "room_id", "status"],
      },
    ],
    transaction,
  });

  const reserva = payment
    ? ((payment.get({ plain: true }) as { Reservation?: { hotel_id: number } }).Reservation ??
      null)
    : null;

  if (!payment || !reserva || !puedeVerHotel(req, reserva.hotel_id)) {
    throw noEncontrado("Pago");
  }

  return payment;
}

export class PaymentController {
  public async getAllPayments(req: Request, res: Response) {
    const filtros = validar(listarPagosQuerySchema, req.query);
    const hotelId = hotelActivo(req);
    const filtroFecha = construirFiltroFechaHora(filtros.from, filtros.to);

    const where: Record<string, unknown> = {};
    if (filtros.reservation_id !== undefined) {
      where.reservation_id = filtros.reservation_id;
    }
    if (filtros.status !== undefined) {
      where.status = filtros.status;
    }
    if (filtroFecha) {
      where.payment_date = filtroFecha;
    }

    const payments = await Payment.findAll({
      where,
      include: [
        {
          model: Reservation,
          where: { hotel_id: hotelId },
          attributes: ["id", "hotel_id", "client_id", "room_id", "status"],
        },
      ],
      order: [
        ["payment_date", "DESC"],
        ["id", "DESC"],
      ],
    });

    res.status(200).json(payments.map(serializarPago));
  }

  public async getPaymentById(req: Request, res: Response) {
    const id = leerIdParam(req.params.id);
    const payment = await obtenerPagoAutorizado(id, req);
    res.status(200).json(serializarPago(payment));
  }

  public async createPayment(req: Request, res: Response) {
    const datos = validar(crearPagoSchema, req.body);

    const creado = await sequelize.transaction(async (transaction) => {
      const reserva = await obtenerReservaAutorizada(datos.reservation_id, req, {
        conMontos: true,
        transaction,
      });

      if (reserva.status === "CANCELLED") {
        throw conflicto("No se pueden registrar pagos para una reserva cancelada");
      }

      const monto = redondear(datos.amount);
      if (monto <= 0) {
        throw solicitudInvalida("El monto debe ser mayor a 0", {
          amount: "El monto debe ser mayor a 0",
        });
      }

      const montos = calcularMontosDeReserva(reserva);
      if (monto > montos.balance) {
        throw conflicto(
          `El monto (${monto}) supera el saldo pendiente (${montos.balance})`,
        );
      }

      return Payment.create(
        {
          reservation_id: reserva.id,
          amount: monto,
          method: datos.method,
          currency: "COP",
          payment_date: datos.payment_date ?? new Date(),
          reference: datos.reference ?? null,
          status: "ACTIVE",
        },
        { transaction },
      );
    });

    res.status(201).json(serializarPago(creado));
  }

  public async voidPayment(req: Request, res: Response) {
    const id = leerIdParam(req.params.id);

    const anulado = await sequelize.transaction(async (transaction) => {
      const payment = await obtenerPagoAutorizado(id, req, transaction);

      if (payment.status === "CANCELLED") {
        throw conflicto("El pago ya fue anulado");
      }

      await payment.update({ status: "CANCELLED" }, { transaction });
      return payment;
    });

    res.status(200).json(serializarPago(anulado));
  }
}
