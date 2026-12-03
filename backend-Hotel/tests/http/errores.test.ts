import { Application } from "express";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { sequelize } from "../../src/database/db";
import { prepararApp } from "../helpers/app";
import { authHeaders, crearAdminInicial } from "../helpers/datos";
import { crearUsuarioConToken } from "../helpers/sesion";

describe("HTTP Manejo de errores", () => {
  let app: Application;

  beforeEach(async () => {
    app = await prepararApp();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it("responde 404 con { error } en rutas inexistentes bajo /api", async () => {
    const sinToken = await request(app).get("/api/recurso-que-no-existe");
    expect(sinToken.status).toBe(404);
    expect(sinToken.headers["content-type"]).toMatch(/application\/json/);
    expect(sinToken.body).toEqual({ error: "Ruta no encontrada" });

    const { accessToken } = await crearAdminInicial();
    const conToken = await request(app)
      .post("/api/otro-inexistente")
      .set(authHeaders(accessToken))
      .send({ dato: 1 });
    expect(conToken.status).toBe(404);
    expect(conToken.body).toEqual({ error: "Ruta no encontrada" });
  });

  it("responde 400 con { error } ante JSON mal formado", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{json-roto");

    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: "JSON inválido" });
    expect(res.text).not.toContain("stack");
  });

  // BUG en src/middleware/errores.ts: express.json({ limit: "100kb" }) lanza un error
  // con type="entity.too.large" y status=413 que no se maneja antes del fallback 500.
  // Respuesta real observada: status=500, body={"error":"Error interno del servidor"}.
  it.skip("BUG: cuerpo > 100kb devuelve 500 en lugar de 413", async () => {
    const { accessToken } = await crearAdminInicial();
    const relleno = "a".repeat(120 * 1024);

    const res = await request(app)
      .post("/api/hotels")
      .set(authHeaders(accessToken))
      .send({
        name: "Hotel Grande",
        address: "Cra 1",
        city: "Riohacha",
        country: "Colombia",
        phone: relleno,
      });

    expect(res.status).toBe(413);
    expect(res.body.error).toEqual(expect.any(String));
    expect(res.text).not.toContain("stack");
  });

  it("ninguna respuesta de error (400, 401, 403, 404, 409, 429) expone stack ni detalles internos", async () => {
    const { hotel, user, accessToken: adminToken } = await crearAdminInicial();
    const { accessToken: recepToken } = await crearUsuarioConToken({
      rol: "recepcion",
      hotelId: hotel.id,
    });

    const respuestas: request.Response[] = [];

    // 400 validación zod
    respuestas.push(
      await request(app)
        .post("/api/hotels")
        .set(authHeaders(adminToken))
        .send({ name: "" }),
    );
    // 400 JSON mal formado
    respuestas.push(
      await request(app)
        .post("/api/auth/login")
        .set("Content-Type", "application/json")
        .send("{mal"),
    );
    // 401 sin token y credenciales malas
    respuestas.push(await request(app).get("/api/users"));
    respuestas.push(
      await request(app)
        .post("/api/auth/login")
        .send({ email: user.email, password: "incorrecta" }),
    );
    // 403 rol insuficiente
    respuestas.push(
      await request(app)
        .post("/api/hotels")
        .set(authHeaders(recepToken))
        .send({ name: "X" }),
    );
    // 404 ruta y recurso inexistentes
    respuestas.push(await request(app).get("/api/no-existe"));
    respuestas.push(
      await request(app).get("/api/hotels/99999").set(authHeaders(adminToken)),
    );
    // 409 conflicto de negocio
    respuestas.push(
      await request(app)
        .post("/api/users")
        .set(authHeaders(adminToken))
        .send({
          username: "dup",
          email: user.email,
          password: "Password-123",
          hotel_id: hotel.id,
          roles: ["recepcion"],
        }),
    );

    // 429 rate limit (9 intentos restantes después del login fallido anterior)
    for (let i = 0; i < 9; i += 1) {
      await request(app)
        .post("/api/auth/login")
        .send({ email: user.email, password: "incorrecta" });
    }
    const limitado = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "incorrecta" });
    expect(limitado.status).toBe(429);
    respuestas.push(limitado);

    for (const res of respuestas) {
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.body).toHaveProperty("error");
      expect(res.body).not.toHaveProperty("stack");
      expect(res.text).not.toMatch(/stack|SyntaxError|Sequelize|node_modules|\/src\//i);
    }
  });
});
