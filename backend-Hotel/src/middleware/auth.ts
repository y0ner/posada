import { Request, Response, NextFunction } from "express";
import { verificarAccessToken } from "../auth/tokens";
import { puedeAcceder } from "../auth/permisos";
import { HttpError } from "../http/errores";
import { Role } from "../models/authorization/Role";
import { User } from "../models/authorization/User";

function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(headerValue.trim());
  return match ? match[1] : null;
}

export const authMiddleware = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const token = extractBearerToken(req.header("Authorization"));
    if (!token) {
      return next(new HttpError(401, "Sesión requerida"));
    }

    const { id } = verificarAccessToken(token);

    const user = await User.findOne({
      where: { id, status: "ACTIVE" },
      include: [
        {
          model: Role,
          where: { is_active: "ACTIVE" },
          required: false,
          through: {
            where: { is_active: "ACTIVE" },
            attributes: [],
          },
        },
      ],
    });

    if (!user) {
      return next(new HttpError(401, "Usuario no encontrado o inactivo"));
    }

    const roles = (user.Roles ?? [])
      .filter((role) => role.is_active === "ACTIVE")
      .map((role) => role.name);

    req.user = {
      id: user.id,
      hotel_id: user.hotel_id,
      roles,
    };

    const routePath = req.route?.path;
    if (typeof routePath !== "string") {
      return next(new HttpError(403, "No tienes permiso para acceder a este recurso"));
    }

    const ruta = `${req.baseUrl}${routePath}`;
    if (!puedeAcceder(req.user.roles, req.method, ruta)) {
      return next(new HttpError(403, "No tienes permiso para acceder a este recurso"));
    }

    next();
  } catch (error) {
    next(error);
  }
};
