import { Request, Response } from "express";
import { z } from "zod";
import { sequelize } from "../database/db";
import { redondear } from "../domain/reservas";
import { conflicto, noEncontrado } from "../http/errores";
import { validar } from "../http/validar";
import { ReservationService } from "../models/ReservationService";
import { Service } from "../models/Service";
import {
  leerIdParam,
  obtenerReservaAutorizada,
  serializarItemServicio,
} from "../services/reservas";

const agregarServicioSchema = z.object({
  service_id: z
    .number()
    .int()
    .positive("service_id debe ser un entero positivo"),
  quantity: z.number().int().min(1, "La cantidad mínima es 1"),
});

export class ReservationServiceController {
  public async getServicesByReservation(req: Request, res: Response) {
    const reservationId = leerIdParam(req.params.id);
    await obtenerReservaAutorizada(reservationId, req);

    const items = await ReservationService.findAll({
      where: { reservation_id: reservationId, status: "ACTIVE" },
      include: [{ model: Service }],
      order: [["id", "ASC"]],
    });

    res.status(200).json(items.map(serializarItemServicio));
  }

  public async createReservationService(req: Request, res: Response) {
    const reservationId = leerIdParam(req.params.id);
    const datos = validar(agregarServicioSchema, req.body);

    const creado = await sequelize.transaction(async (transaction) => {
      const reserva = await obtenerReservaAutorizada(reservationId, req, { transaction });
      if (reserva.status === "CANCELLED" || reserva.status === "CHECKED_OUT") {
        throw conflicto(
          "No se pueden agregar servicios a una reserva cancelada o con check-out",
        );
      }

      const servicio = await Service.findByPk(datos.service_id, { transaction });
      if (!servicio) {
        throw noEncontrado("Servicio");
      }
      if (servicio.status !== "ACTIVE") {
        throw conflicto("El servicio no está activo");
      }

      const item = await ReservationService.create(
        {
          reservation_id: reserva.id,
          service_id: datos.service_id,
          quantity: datos.quantity,
          unit_price: redondear(Number(servicio.price)),
          status: "ACTIVE",
        },
        { transaction },
      );

      return ReservationService.findByPk(item.id, {
        include: [{ model: Service }],
        transaction,
      });
    });

    res.status(201).json(serializarItemServicio(creado!));
  }

  public async deleteReservationService(req: Request, res: Response) {
    const reservationId = leerIdParam(req.params.id);
    const itemId = leerIdParam(req.params.itemId, "itemId");

    await sequelize.transaction(async (transaction) => {
      const reserva = await obtenerReservaAutorizada(reservationId, req, { transaction });
      if (reserva.status === "CANCELLED" || reserva.status === "CHECKED_OUT") {
        throw conflicto(
          "No se pueden quitar servicios de una reserva cancelada o con check-out",
        );
      }

      const item = await ReservationService.findOne({
        where: { id: itemId, reservation_id: reserva.id, status: "ACTIVE" },
        transaction,
      });
      if (!item) {
        throw noEncontrado("Servicio de la reserva");
      }

      await item.update({ status: "INACTIVE" }, { transaction });
    });

    res.status(204).send();
  }
}
