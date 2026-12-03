import { NextFunction, Request, Response } from "express";
import { UniqueConstraintError, ValidationError } from "sequelize";
import { env } from "../config/env";
import { HttpError } from "../http/errores";

const BODY_PARSER_ERRORS = new Map<string, { status: number; error: string }>([
  ["entity.parse.failed", { status: 400, error: "JSON inválido" }],
  ["entity.too.large", { status: 413, error: "El cuerpo de la petición es demasiado grande" }],
]);

function getBodyParserError(value: unknown): { status: number; error: string } | undefined {
  if (typeof value !== "object" || value === null || !("type" in value)) {
    return undefined;
  }
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" ? BODY_PARSER_ERRORS.get(type) : undefined;
}

function extractSequelizeFields(validationError: ValidationError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const item of validationError.errors) {
    const field = item.path || "_";
    if (!fields[field]) {
      fields[field] = item.message;
    }
  }
  return fields;
}

/** Responde 404 en formato JSON para rutas inexistentes bajo /api. */
export function rutaNoEncontrada(req: Request, res: Response, next: NextFunction): void {
  if (req.baseUrl === "/api" || req.path === "/api" || req.path.startsWith("/api/")) {
    res.status(404).json({ error: "Ruta no encontrada" });
    return;
  }
  next();
}

/** Manejador central de errores HTTP que evita filtrar detalles internos al cliente. */
export function manejadorDeErrores(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof HttpError) {
    const { status, message, fields } = err;
    res.status(status).json(fields !== undefined ? { error: message, fields } : { error: message });
    return;
  }

  if (err instanceof UniqueConstraintError) {
    res.status(409).json({ error: "Ya existe un registro con esos datos" });
    return;
  }

  if (err instanceof ValidationError) {
    const fields = extractSequelizeFields(err);
    res.status(400).json(
      Object.keys(fields).length > 0
        ? { error: "Datos inválidos", fields }
        : { error: "Datos inválidos" },
    );
    return;
  }

  const bodyParserError = getBodyParserError(err);
  if (bodyParserError) {
    res.status(bodyParserError.status).json({ error: bodyParserError.error });
    return;
  }

  if (env.NODE_ENV !== "test") {
    console.error(err);
  }
  res.status(500).json({ error: "Error interno del servidor" });
}
