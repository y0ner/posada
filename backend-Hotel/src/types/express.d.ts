// Contrato compartido: el middleware de autenticación deja aquí al usuario de la sesión.
import "express";

export interface UsuarioSesion {
  id: number;
  hotel_id: number;
  roles: string[];
}

declare module "express-serve-static-core" {
  interface Request {
    user?: UsuarioSesion;
  }
}
