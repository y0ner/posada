import { Request } from "express";
import { UsuarioSesion } from "../types/express";
import { HttpError } from "./errores";

export function usuarioDe(req: Request): UsuarioSesion {
  if (!req.user) throw new HttpError(401, "Sesión requerida");
  return req.user;
}

export const esAdmin = (req: Request) => usuarioDe(req).roles.includes("admin");

// Hotel sobre el que trabaja la petición: el admin puede elegir otro con ?hotel_id=,
// el resto de roles siempre trabaja con el hotel de su usuario.
export function hotelActivo(req: Request): number {
  const usuario = usuarioDe(req);
  const pedido = Number(req.query.hotel_id);
  if (esAdmin(req) && Number.isInteger(pedido) && pedido > 0) return pedido;
  return usuario.hotel_id;
}

// Para recursos que pertenecen a un hotel: un usuario que no es admin solo ve los de su hotel.
export function puedeVerHotel(req: Request, hotelId: number): boolean {
  return esAdmin(req) || usuarioDe(req).hotel_id === Number(hotelId);
}
