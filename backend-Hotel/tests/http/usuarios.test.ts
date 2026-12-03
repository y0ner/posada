import { Application } from "express";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { sequelize } from "../../src/database/db";
import { Role } from "../../src/models/authorization/Role";
import { prepararApp } from "../helpers/app";
import { authHeaders, crearAdminInicial, crearHotel } from "../helpers/datos";
import { crearUsuarioConToken } from "../helpers/sesion";

describe("HTTP /api/users y /api/roles", () => {
  let app: Application;

  beforeEach(async () => {
    app = await prepararApp();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it("responde 401 sin token y 403 si el usuario tiene rol recepcion", async () => {
    const { hotel } = await crearAdminInicial();
    const { accessToken: tokenRecepcion } = await crearUsuarioConToken({
      rol: "recepcion",
      hotelId: hotel.id,
    });

    const rutas = [
      () => request(app).get("/api/users"),
      () => request(app).get("/api/users/1"),
      () => request(app).post("/api/users").send({}),
      () => request(app).patch("/api/users/1").send({}),
      () => request(app).delete("/api/users/1"),
      () => request(app).get("/api/roles"),
    ];

    for (const peticion of rutas) {
      const sinToken = await peticion();
      expect(sinToken.status).toBe(401);

      const comoRecepcion = await peticion().set(authHeaders(tokenRecepcion));
      expect(comoRecepcion.status).toBe(403);
    }
  });

  it("no expone registro público", async () => {
    const reg1 = await request(app).post("/api/register").send({
      username: "x",
      email: "x@pruebas.posada.local",
      password: "Password-123",
    });
    expect(reg1.status).toBe(404);

    const reg2 = await request(app).post("/api/auth/register").send({
      username: "x",
      email: "x@pruebas.posada.local",
      password: "Password-123",
    });
    expect(reg2.status).toBe(404);
  });

  it("admin lista roles y crea usuarios asignando roles por nombre sin devolver hash", async () => {
    const { hotel, accessToken: tokenAdmin } = await crearAdminInicial();
    await Role.findOrCreate({
      where: { name: "recepcion" },
      defaults: { name: "recepcion", is_active: "ACTIVE" },
    });

    const rolesRes = await request(app).get("/api/roles").set(authHeaders(tokenAdmin));
    expect(rolesRes.status).toBe(200);
    expect(rolesRes.body.map((r: { name: string }) => r.name)).toEqual(
      expect.arrayContaining(["admin", "recepcion"]),
    );

    const creado = await request(app)
      .post("/api/users")
      .set(authHeaders(tokenAdmin))
      .send({
        username: "lucia.recepcion",
        email: "lucia@pruebas.posada.local",
        password: "Clave-segura-123",
        hotel_id: hotel.id,
        roles: ["recepcion"],
      });

    expect(creado.status).toBe(201);
    expect(creado.body).toEqual({
      id: expect.any(Number),
      username: "lucia.recepcion",
      email: "lucia@pruebas.posada.local",
      hotel_id: hotel.id,
      roles: ["recepcion"],
      status: "ACTIVE",
      hotel: { id: hotel.id, name: hotel.name },
    });
    expect(JSON.stringify(creado.body)).not.toContain("password");
    expect(JSON.stringify(creado.body)).not.toMatch(/\$2[aby]\$/);

    const lista = await request(app).get("/api/users").set(authHeaders(tokenAdmin));
    expect(lista.status).toBe(200);
    expect(JSON.stringify(lista.body)).not.toContain("password");
    expect(JSON.stringify(lista.body)).not.toMatch(/\$2[aby]\$/);

    const detalle = await request(app)
      .get(`/api/users/${creado.body.id}`)
      .set(authHeaders(tokenAdmin));
    expect(detalle.status).toBe(200);
    expect(JSON.stringify(detalle.body)).not.toMatch(/\$2[aby]\$/);

    const loginNuevo = await request(app).post("/api/auth/login").send({
      email: "lucia@pruebas.posada.local",
      password: "Clave-segura-123",
    });
    expect(loginNuevo.status).toBe(200);
    expect(loginNuevo.body.user.roles).toEqual(["recepcion"]);
  });

  it("valida campos, rechaza correo duplicado 409 y hotel o usuario inexistente 404", async () => {
    const { hotel, user: admin, accessToken: tokenAdmin } = await crearAdminInicial();
    await Role.findOrCreate({
      where: { name: "recepcion" },
      defaults: { name: "recepcion", is_active: "ACTIVE" },
    });

    const invalido = await request(app)
      .post("/api/users")
      .set(authHeaders(tokenAdmin))
      .send({
        username: "",
        email: "no-valido",
        password: "123",
        hotel_id: hotel.id,
        roles: [],
      });
    expect(invalido.status).toBe(400);
    expect(invalido.body.fields).toMatchObject({
      username: expect.any(String),
      email: expect.any(String),
      password: expect.any(String),
      roles: expect.any(String),
    });

    const rolInexistente = await request(app)
      .post("/api/users")
      .set(authHeaders(tokenAdmin))
      .send({
        username: "pepe",
        email: "pepe@pruebas.posada.local",
        password: "Clave-segura-123",
        hotel_id: hotel.id,
        roles: ["gerente_inexistente"],
      });
    expect(rolInexistente.status).toBe(400);
    expect(rolInexistente.body.fields).toHaveProperty("roles");

    const hotelInexistente = await request(app)
      .post("/api/users")
      .set(authHeaders(tokenAdmin))
      .send({
        username: "pepe",
        email: "pepe@pruebas.posada.local",
        password: "Clave-segura-123",
        hotel_id: 99999,
        roles: ["recepcion"],
      });
    expect(hotelInexistente.status).toBe(404);

    const correoDuplicado = await request(app)
      .post("/api/users")
      .set(authHeaders(tokenAdmin))
      .send({
        username: "duplicado",
        email: admin.email,
        password: "Clave-segura-123",
        hotel_id: hotel.id,
        roles: ["recepcion"],
      });
    expect(correoDuplicado.status).toBe(409);

    const idInvalido = await request(app).get("/api/users/abc").set(authHeaders(tokenAdmin));
    expect(idInvalido.status).toBe(400);

    const noExiste = await request(app).get("/api/users/99999").set(authHeaders(tokenAdmin));
    expect(noExiste.status).toBe(404);
  });

  it("actualiza usuario y realiza borrado lógico revocando sus refresh tokens", async () => {
    const { hotel, user: admin, accessToken: tokenAdmin } = await crearAdminInicial();
    const otroHotel = await crearHotel(app, tokenAdmin);
    await Role.findOrCreate({
      where: { name: "recepcion" },
      defaults: { name: "recepcion", is_active: "ACTIVE" },
    });

    const creado = await request(app)
      .post("/api/users")
      .set(authHeaders(tokenAdmin))
      .send({
        username: "carlos.op",
        email: "carlos@pruebas.posada.local",
        password: "Clave-inicial-123",
        hotel_id: hotel.id,
        roles: ["recepcion"],
      });
    const userId = creado.body.id as number;

    const conflictoEmail = await request(app)
      .patch(`/api/users/${userId}`)
      .set(authHeaders(tokenAdmin))
      .send({ email: admin.email });
    expect(conflictoEmail.status).toBe(409);

    const actualizado = await request(app)
      .patch(`/api/users/${userId}`)
      .set(authHeaders(tokenAdmin))
      .send({
        username: "carlos.admin",
        hotel_id: otroHotel.id,
        roles: ["admin"],
        password: "Clave-nueva-456",
      });
    expect(actualizado.status).toBe(200);
    expect(actualizado.body.username).toBe("carlos.admin");
    expect(actualizado.body.hotel_id).toBe(otroHotel.id);
    expect(actualizado.body.roles).toEqual(["admin"]);
    expect(JSON.stringify(actualizado.body)).not.toMatch(/\$2[aby]\$/);

    const login = await request(app).post("/api/auth/login").send({
      email: "carlos@pruebas.posada.local",
      password: "Clave-nueva-456",
    });
    expect(login.status).toBe(200);

    const borrado = await request(app)
      .delete(`/api/users/${userId}`)
      .set(authHeaders(tokenAdmin));
    expect(borrado.status).toBe(204);

    const activos = await request(app).get("/api/users").set(authHeaders(tokenAdmin));
    expect(activos.body.some((u: { id: number }) => u.id === userId)).toBe(false);

    const inactivos = await request(app)
      .get("/api/users?status=INACTIVE")
      .set(authHeaders(tokenAdmin));
    expect(inactivos.body.some((u: { id: number }) => u.id === userId)).toBe(true);

    const loginDespues = await request(app).post("/api/auth/login").send({
      email: "carlos@pruebas.posada.local",
      password: "Clave-nueva-456",
    });
    expect(loginDespues.status).toBe(401);

    const refreshDespues = await request(app).post("/api/auth/refresh").send({
      refreshToken: login.body.refreshToken,
    });
    expect(refreshDespues.status).toBe(401);

    const borrarInexistente = await request(app)
      .delete("/api/users/99999")
      .set(authHeaders(tokenAdmin));
    expect(borrarInexistente.status).toBe(404);
  });
});
