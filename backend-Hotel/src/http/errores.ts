// Error de negocio o de validación con su código HTTP. El manejador central
// (middleware de errores) lo convierte en { error, fields? } sin filtrar detalles internos.
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const noEncontrado = (que: string) => new HttpError(404, `${que} no encontrado`);
export const conflicto = (mensaje: string) => new HttpError(409, mensaje);
export const solicitudInvalida = (mensaje: string, fields?: Record<string, string>) =>
  new HttpError(400, mensaje, fields);
