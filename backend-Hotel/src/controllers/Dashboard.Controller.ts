import { Request, Response } from "express";
import { z } from "zod";
import { hotelActivo } from "../http/sesion";
import { validar } from "../http/validar";
import { fechaYmdSchema } from "../services/reservas";
import { tableroDelDia } from "../services/tablero";

const dashboardQuerySchema = z.object({
  date: fechaYmdSchema.optional(),
});

/** Devuelve la fecha actual en formato YYYY-MM-DD según la zona local del servidor. */
export function fechaHoyLocal(ahora: Date = new Date()): string {
  const anio = String(ahora.getFullYear()).padStart(4, "0");
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

export class DashboardController {
  public async getDashboard(req: Request, res: Response) {
    const query = validar(dashboardQuerySchema, req.query);
    const fecha = query.date ?? fechaHoyLocal();
    const hotelId = hotelActivo(req);

    const tablero = await tableroDelDia(hotelId, fecha);
    res.status(200).json(tablero);
  }
}
