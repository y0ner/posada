import express, { Application } from "express";
import { UniqueConstraintError, ValidationError, ValidationErrorItem } from "sequelize";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { validarEntornoDeArranque } from "../src/config/env";
import { sequelize } from "../src/database/db";
import { HttpError } from "../src/http/errores";
import { manejadorDeErrores } from "../src/middleware/errores";
import { prepararApp } from "./helpers/app";

describe("Plataforma del servidor", () => {
  let app: Application;

  beforeAll(async () => {
    app = await prepararApp();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it("responde 200 con { status: 'ok' } en GET /api/health", async () => {
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("responde 404 en JSON para rutas inexistentes bajo /api", async () => {
    const res = await request(app).get("/api/no-existe");

    expect(res.status).toBe(404);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: "Ruta no encontrada" });
  });

  it("responde 400 cuando recibe un cuerpo JSON mal formado", async () => {
    const res = await request(app)
      .post("/api/no-existe")
      .set("Content-Type", "application/json")
      .send("{json-invalido");

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "JSON inválido" });
  });

  it("incluye cabeceras de seguridad de helmet", async () => {
    const res = await request(app).get("/api/health");

    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBeDefined();
  });

  it("permite CORS para http://localhost:4200 y rechaza otro origen", async () => {
    const allowed = await request(app)
      .get("/api/health")
      .set("Origin", "http://localhost:4200");

    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:4200");

    const disallowed = await request(app)
      .get("/api/health")
      .set("Origin", "http://origen-externo.example");

    expect(disallowed.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("convierte errores conocidos e inesperados sin filtrar detalles internos", async () => {
    const testApp = express();

    testApp.get("/http-error", () => {
      throw new HttpError(409, "x");
    });
    testApp.get("/http-validation", () => {
      throw new HttpError(400, "Datos inválidos", { campo: "Requerido" });
    });
    testApp.get("/unexpected-error", () => {
      throw new Error("secreto");
    });
    testApp.get("/unique-error", () => {
      throw new UniqueConstraintError({});
    });
    testApp.get("/sequelize-validation", () => {
      const item = new ValidationErrorItem(
        "No puede estar vacío",
        "validation error",
        "email",
        "",
        null as never,
        "notEmpty",
        "notEmpty",
        [],
      );
      throw new ValidationError("Error de validación", [item]);
    });
    testApp.use(manejadorDeErrores);

    const httpErrRes = await request(testApp).get("/http-error");
    expect(httpErrRes.status).toBe(409);
    expect(httpErrRes.body).toEqual({ error: "x" });

    const httpValidationRes = await request(testApp).get("/http-validation");
    expect(httpValidationRes.status).toBe(400);
    expect(httpValidationRes.body).toEqual({
      error: "Datos inválidos",
      fields: { campo: "Requerido" },
    });

    const unexpectedRes = await request(testApp).get("/unexpected-error");
    expect(unexpectedRes.status).toBe(500);
    expect(unexpectedRes.body).toEqual({ error: "Error interno del servidor" });
    expect(unexpectedRes.text).not.toContain("secreto");

    const uniqueRes = await request(testApp).get("/unique-error");
    expect(uniqueRes.status).toBe(409);
    expect(uniqueRes.body).toEqual({ error: "Ya existe un registro con esos datos" });

    const seqValRes = await request(testApp).get("/sequelize-validation");
    expect(seqValRes.status).toBe(400);
    expect(seqValRes.body).toEqual({
      error: "Datos inválidos",
      fields: { email: "No puede estar vacío" },
    });
  });

  it("validarEntornoDeArranque falla con un secreto corto o vacío y acepta uno de 32+ caracteres", () => {
    vi.stubEnv("JWT_SECRET", "corto");
    expect(() => validarEntornoDeArranque()).toThrow(/JWT_SECRET/);

    vi.stubEnv("JWT_SECRET", "");
    expect(() => validarEntornoDeArranque()).toThrow(/JWT_SECRET/);

    vi.stubEnv("JWT_SECRET", "a".repeat(32));
    expect(() => validarEntornoDeArranque()).not.toThrow();
  });

  it("prepararApp puede ejecutarse más de una vez sin duplicar asociaciones", async () => {
    const secondApp = await prepararApp();
    const res = await request(secondApp).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});
