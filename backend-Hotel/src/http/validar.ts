import { ZodType } from "zod";
import { HttpError } from "./errores";

// Valida datos de entrada con un esquema zod; si fallan, lanza HttpError 400
// con un mensaje por campo.
export function validar<T>(esquema: ZodType<T>, datos: unknown): T {
  const resultado = esquema.safeParse(datos);
  if (resultado.success) return resultado.data;
  const fields: Record<string, string> = {};
  for (const problema of resultado.error.issues) {
    const campo = problema.path.join(".") || "_";
    if (!fields[campo]) fields[campo] = problema.message;
  }
  throw new HttpError(400, "Datos inválidos", fields);
}
