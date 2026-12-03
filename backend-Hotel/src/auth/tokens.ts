import crypto from "crypto";
import jwt from "jsonwebtoken";
import { HttpError } from "../http/errores";

const ACCESS_TOKEN_EXPIRY = "15m";
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MIN_JWT_SECRET_LENGTH = 32;

function obtenerSecretoJwt(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET debe configurarse con al menos ${MIN_JWT_SECRET_LENGTH} caracteres`,
    );
  }
  return secret;
}

function hashRefreshToken(valor: string): string {
  return crypto.createHash("sha256").update(valor).digest("hex");
}

export function firmarAccessToken(payload: { id: number }): string {
  const secret = obtenerSecretoJwt();
  return jwt.sign({ id: payload.id }, secret, { expiresIn: ACCESS_TOKEN_EXPIRY });
}

export function verificarAccessToken(token: string): { id: number } {
  const secret = obtenerSecretoJwt();
  try {
    const decoded = jwt.verify(token, secret);
    if (
      typeof decoded !== "object" ||
      decoded === null ||
      typeof decoded.id !== "number" ||
      !Number.isInteger(decoded.id) ||
      decoded.id <= 0
    ) {
      throw new HttpError(401, "Token inválido o vencido");
    }
    return { id: decoded.id };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(401, "Token inválido o vencido");
  }
}

async function cargarDependenciasRefresh() {
  const [{ sequelize }, { RefreshToken }, { User }] = await Promise.all([
    import("../database/db"),
    import("../models/authorization/RefreshToken"),
    import("../models/authorization/User"),
  ]);
  return { sequelize, RefreshToken, User };
}

export async function crearRefreshToken(
  userId: number,
  deviceInfo?: string,
  transaction?: import("sequelize").Transaction,
): Promise<string> {
  const { RefreshToken } = await cargarDependenciasRefresh();
  const valor = crypto.randomBytes(48).toString("hex");
  const tokenHash = hashRefreshToken(valor);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  await RefreshToken.create(
    {
      user_id: userId,
      token: tokenHash,
      device_info: deviceInfo ?? null,
      is_valid: true,
      expires_at: expiresAt,
    },
    { transaction },
  );

  return valor;
}

export async function rotarRefreshToken(
  valor: string,
): Promise<{ userId: number; refreshToken: string }> {
  if (!valor) {
    throw new HttpError(401, "Refresh token inválido o vencido");
  }

  const { sequelize, RefreshToken, User } = await cargarDependenciasRefresh();
  const tokenHash = hashRefreshToken(valor);

  return sequelize.transaction(async (transaction) => {
    const record = await RefreshToken.findOne({
      where: { token: tokenHash },
      transaction,
    });

    if (
      !record ||
      !record.is_valid ||
      !record.expires_at ||
      new Date(record.expires_at).getTime() <= Date.now()
    ) {
      throw new HttpError(401, "Refresh token inválido o vencido");
    }

    const user = await User.findOne({
      where: { id: record.user_id, status: "ACTIVE" },
      transaction,
    });
    if (!user) {
      throw new HttpError(401, "Refresh token inválido o vencido");
    }

    const [updated] = await RefreshToken.update(
      { is_valid: false },
      { where: { id: record.id, is_valid: true }, transaction },
    );
    if (updated === 0) {
      throw new HttpError(401, "Refresh token inválido o vencido");
    }

    const refreshToken = await crearRefreshToken(
      record.user_id,
      record.device_info ?? undefined,
      transaction,
    );

    return { userId: record.user_id, refreshToken };
  });
}

export async function revocarRefreshToken(valor: string): Promise<void> {
  if (!valor) return;
  const { RefreshToken } = await cargarDependenciasRefresh();
  const tokenHash = hashRefreshToken(valor);
  await RefreshToken.update(
    { is_valid: false },
    { where: { token: tokenHash, is_valid: true } },
  );
}
