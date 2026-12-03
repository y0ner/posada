import { Request, Response } from "express";
import { z } from "zod";
import {
  crearRefreshToken,
  firmarAccessToken,
  revocarRefreshToken,
  rotarRefreshToken,
} from "../../auth/tokens";
import { HttpError } from "../../http/errores";
import { usuarioDe } from "../../http/sesion";
import { validar } from "../../http/validar";
import { User } from "../../models/authorization/User";
import { serializeUser, userRelationsInclude } from "./user.controller";

const loginSchema = z.object({
  email: z.string().trim().email("Correo electrónico inválido"),
  password: z.string().min(1, "La contraseña es requerida"),
});

const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(1, "Refresh token requerido"),
});

export class AuthController {
  public async login(req: Request, res: Response): Promise<void> {
    const { email, password } = validar(loginSchema, req.body);

    const user = await User.scope("conPassword").findOne({
      where: { email, status: "ACTIVE" },
      include: userRelationsInclude,
    });

    if (!user || !(await user.checkPassword(password))) {
      throw new HttpError(401, "Credenciales inválidas");
    }

    const accessToken = firmarAccessToken({ id: user.id });
    const deviceInfo = req.header("user-agent") ?? undefined;
    const refreshToken = await crearRefreshToken(user.id, deviceInfo);

    res.status(200).json({
      user: serializeUser(user),
      accessToken,
      refreshToken,
    });
  }

  public async refresh(req: Request, res: Response): Promise<void> {
    const { refreshToken } = validar(refreshTokenSchema, req.body);
    const { userId, refreshToken: nextRefreshToken } = await rotarRefreshToken(refreshToken);
    const accessToken = firmarAccessToken({ id: userId });

    res.status(200).json({
      accessToken,
      refreshToken: nextRefreshToken,
    });
  }

  public async logout(req: Request, res: Response): Promise<void> {
    const { refreshToken } = validar(refreshTokenSchema, req.body);
    await revocarRefreshToken(refreshToken);
    res.status(204).send();
  }

  public async me(req: Request, res: Response): Promise<void> {
    const { id } = usuarioDe(req);
    const user = await User.findOne({
      where: { id, status: "ACTIVE" },
      include: userRelationsInclude,
    });

    if (!user) {
      throw new HttpError(401, "Sesión requerida");
    }

    res.status(200).json(serializeUser(user));
  }
}
