import crypto from "crypto";
import { Application } from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { sequelize } from "../../src/database/db";
import { RefreshToken } from "../../src/models/authorization/RefreshToken";
import { User } from "../../src/models/authorization/User";
import { prepararApp } from "../helpers/app";
import { authHeaders, crearAdminInicial } from "../helpers/datos";

describe("HTTP /api/auth", () => {
  let app: Application;

  beforeEach(async () => {
    app = await prepararApp();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it("inicia sesión con credenciales válidas y nunca expone password", async () => {
    const { user, hotel } = await crearAdminInicial();
    await user.update({ password: "Clave-segura-123" });

    const res = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "Clave-segura-123",
    });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).toEqual(expect.any(String));
    expect(res.body.user).toEqual({
      id: user.id,
      username: user.username,
      email: user.email,
      hotel_id: hotel.id,
      roles: ["admin"],
      status: "ACTIVE",
      hotel: { id: hotel.id, name: hotel.name },
    });
    expect(JSON.stringify(res.body)).not.toContain("password");
    expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/);
  });

  it("responde 400 con fields si el cuerpo de login es inválido", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "correo-no-valido",
      password: "",
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
    expect(res.body.fields).toMatchObject({
      email: expect.any(String),
      password: expect.any(String),
    });
  });

  it("responde 401 con clave incorrecta, correo inexistente o usuario INACTIVE", async () => {
    const { user } = await crearAdminInicial();
    await user.update({ password: "Clave-segura-123" });

    const claveIncorrecta = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "otra-clave-incorrecta",
    });
    expect(claveIncorrecta.status).toBe(401);
    expect(claveIncorrecta.body).toEqual({ error: "Credenciales inválidas" });

    const correoInexistente = await request(app).post("/api/auth/login").send({
      email: "no-existe@pruebas.posada.local",
      password: "Clave-segura-123",
    });
    expect(correoInexistente.status).toBe(401);
    expect(correoInexistente.body).toEqual({ error: "Credenciales inválidas" });

    await user.update({ status: "INACTIVE" });
    const inactivo = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "Clave-segura-123",
    });
    expect(inactivo.status).toBe(401);
    expect(inactivo.body).toEqual({ error: "Credenciales inválidas" });
  });

  it("rota el refreshToken e invalida el anterior", async () => {
    const { user } = await crearAdminInicial();
    await user.update({ password: "Clave-segura-123" });

    const login = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "Clave-segura-123",
    });
    const primerRefresh = login.body.refreshToken as string;

    const refresco = await request(app).post("/api/auth/refresh").send({
      refreshToken: primerRefresh,
    });
    expect(refresco.status).toBe(200);
    expect(refresco.body.accessToken).toEqual(expect.any(String));
    expect(refresco.body.refreshToken).toEqual(expect.any(String));
    expect(refresco.body.refreshToken).not.toBe(primerRefresh);

    const reusoViejo = await request(app).post("/api/auth/refresh").send({
      refreshToken: primerRefresh,
    });
    expect(reusoViejo.status).toBe(401);

    const reusoNuevo = await request(app).post("/api/auth/refresh").send({
      refreshToken: refresco.body.refreshToken,
    });
    expect(reusoNuevo.status).toBe(200);
  });

  it("rechaza con 400 o 401 refreshToken faltante, desconocido, vencido o de usuario inactivo", async () => {
    const { user } = await crearAdminInicial();
    await user.update({ password: "Clave-segura-123" });

    const sinToken = await request(app).post("/api/auth/refresh").send({});
    expect(sinToken.status).toBe(400);
    expect(sinToken.body.fields).toHaveProperty("refreshToken");

    const desconocido = await request(app).post("/api/auth/refresh").send({
      refreshToken: "token-inexistente-en-bd",
    });
    expect(desconocido.status).toBe(401);

    const valorVencido = "refresh-token-vencido-de-prueba";
    const hashVencido = crypto.createHash("sha256").update(valorVencido).digest("hex");
    await RefreshToken.create({
      user_id: user.id,
      token: hashVencido,
      is_valid: true,
      expires_at: new Date(Date.now() - 60_000),
    });

    const vencido = await request(app).post("/api/auth/refresh").send({
      refreshToken: valorVencido,
    });
    expect(vencido.status).toBe(401);

    const login = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "Clave-segura-123",
    });
    await User.update({ status: "INACTIVE" }, { where: { id: user.id } });

    const deInactivo = await request(app).post("/api/auth/refresh").send({
      refreshToken: login.body.refreshToken,
    });
    expect(deInactivo.status).toBe(401);
  });

  it("revoca el refreshToken en logout y responde 204", async () => {
    const { user } = await crearAdminInicial();
    await user.update({ password: "Clave-segura-123" });

    const sinSesion = await request(app).post("/api/auth/logout").send({
      refreshToken: "cualquiera",
    });
    expect(sinSesion.status).toBe(401);

    const login = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "Clave-segura-123",
    });

    const sinBody = await request(app)
      .post("/api/auth/logout")
      .set(authHeaders(login.body.accessToken))
      .send({});
    expect(sinBody.status).toBe(400);
    expect(sinBody.body.fields).toHaveProperty("refreshToken");

    const logout = await request(app)
      .post("/api/auth/logout")
      .set(authHeaders(login.body.accessToken))
      .send({ refreshToken: login.body.refreshToken });
    expect(logout.status).toBe(204);

    const intentoRefresh = await request(app).post("/api/auth/refresh").send({
      refreshToken: login.body.refreshToken,
    });
    expect(intentoRefresh.status).toBe(401);
  });

  it("devuelve el usuario autenticado en GET /api/auth/me y rechaza tokens inválidos o vencidos", async () => {
    const { user, hotel, accessToken } = await crearAdminInicial();

    const sinToken = await request(app).get("/api/auth/me");
    expect(sinToken.status).toBe(401);

    const tokenInvalido = await request(app)
      .get("/api/auth/me")
      .set(authHeaders("jwt.invalido.firmado"));
    expect(tokenInvalido.status).toBe(401);

    const tokenVencido = jwt.sign({ id: user.id }, process.env.JWT_SECRET!, {
      expiresIn: -10,
    });
    const vencidoRes = await request(app)
      .get("/api/auth/me")
      .set(authHeaders(tokenVencido));
    expect(vencidoRes.status).toBe(401);

    const me = await request(app).get("/api/auth/me").set(authHeaders(accessToken));
    expect(me.status).toBe(200);
    expect(me.body).toEqual({
      id: user.id,
      username: user.username,
      email: user.email,
      hotel_id: hotel.id,
      roles: ["admin"],
      status: "ACTIVE",
      hotel: { id: hotel.id, name: hotel.name },
    });
    expect(JSON.stringify(me.body)).not.toContain("password");

    await user.update({ status: "INACTIVE" });
    const meInactivo = await request(app).get("/api/auth/me").set(authHeaders(accessToken));
    expect(meInactivo.status).toBe(401);
  });

  it("limita a 10 intentos de login y responde 429 en el intento 11 con el mensaje del contrato", async () => {
    const { user } = await crearAdminInicial();

    for (let i = 0; i < 10; i += 1) {
      const intento = await request(app).post("/api/auth/login").send({
        email: user.email,
        password: "clave-equivocada",
      });
      expect(intento.status).toBe(401);
    }

    const bloqueado = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: "clave-equivocada",
    });
    expect(bloqueado.status).toBe(429);
    expect(bloqueado.body).toEqual({ error: "Demasiados intentos, espera unos minutos" });
  });
});
