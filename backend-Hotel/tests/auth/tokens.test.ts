import jwt from "jsonwebtoken";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { firmarAccessToken, verificarAccessToken } from "../../src/auth/tokens";
import { HttpError } from "../../src/http/errores";

const SECRETO_PRUEBA = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("tokens", () => {
  const secretoOriginal = process.env.JWT_SECRET;

  beforeEach(() => {
    process.env.JWT_SECRET = SECRETO_PRUEBA;
  });

  afterEach(() => {
    if (secretoOriginal === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = secretoOriginal;
    }
  });

  it("firma y verifica un access token valido con expiracion de 15 minutos", () => {
    const token = firmarAccessToken({ id: 42 });
    const payload = verificarAccessToken(token);

    expect(payload).toEqual({ id: 42 });

    const decoded = jwt.decode(token) as jwt.JwtPayload;
    expect(decoded.exp! - decoded.iat!).toBe(15 * 60);
  });

  it("lanza HttpError 401 si el token fue alterado", () => {
    const token = firmarAccessToken({ id: 7 });
    const partes = token.split(".");
    const firmaAlterada =
      partes[2].slice(0, -1) + (partes[2].endsWith("a") ? "b" : "a");
    const tokenAlterado = `${partes[0]}.${partes[1]}.${firmaAlterada}`;

    let capturado: unknown;
    try {
      verificarAccessToken(tokenAlterado);
    } catch (error) {
      capturado = error;
    }

    expect(capturado).toBeInstanceOf(HttpError);
    expect((capturado as HttpError).status).toBe(401);
  });

  it("lanza HttpError 401 si el token esta vencido", () => {
    const tokenVencido = jwt.sign({ id: 9 }, SECRETO_PRUEBA, { expiresIn: -10 });

    let capturado: unknown;
    try {
      verificarAccessToken(tokenVencido);
    } catch (error) {
      capturado = error;
    }

    expect(capturado).toBeInstanceOf(HttpError);
    expect((capturado as HttpError).status).toBe(401);
  });

  it("lanza HttpError 401 si el token se firmo con otro secreto o sin id valido", () => {
    const tokenOtroSecreto = jwt.sign({ id: 1 }, "otro_secreto_muy_largo_de_mas_de_32_chars", {
      expiresIn: "15m",
    });
    const tokenSinId = jwt.sign({ sub: "usuario" }, SECRETO_PRUEBA, {
      expiresIn: "15m",
    });

    for (const token of [tokenOtroSecreto, tokenSinId, "token-malformado"]) {
      let capturado: unknown;
      try {
        verificarAccessToken(token);
      } catch (error) {
        capturado = error;
      }
      expect(capturado).toBeInstanceOf(HttpError);
      expect((capturado as HttpError).status).toBe(401);
    }
  });

  it("lanza un error si JWT_SECRET falta o tiene menos de 32 caracteres", () => {
    process.env.JWT_SECRET = "secreto-corto-31-caracteres-123";
    expect(() => firmarAccessToken({ id: 1 })).toThrow();
    expect(() => verificarAccessToken("cualquier.token.jwt")).toThrow();

    delete process.env.JWT_SECRET;
    expect(() => firmarAccessToken({ id: 1 })).toThrow();
    expect(() => verificarAccessToken("cualquier.token.jwt")).toThrow();
  });
});
