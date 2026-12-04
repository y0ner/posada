import { Application } from "express";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { sequelize } from "../../src/database/db";
import { prepararApp } from "../helpers/app";
import {
  authHeaders,
  crearAdminInicial,
  crearCliente,
  crearHabitacion,
  crearHotel,
  crearServicio,
  crearTarifa,
  crearTemporada,
  crearTipoHabitacion,
} from "../helpers/datos";
import { crearUsuarioConToken } from "../helpers/sesion";

describe("HTTP Catálogo (/api/hotels, room-types, rooms, seasons, rates, services, clients)", () => {
  let app: Application;

  beforeEach(async () => {
    app = await prepararApp();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it("aplica los cuatro 409 del contrato en creación y edición", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const otroHotel = await crearHotel(app, adminToken, { name: "Hotel Alterno" });
    const headers = authHeaders(adminToken);

    // 1. Número de habitación único por hotel
    const tipo = await crearTipoHabitacion(app, adminToken, { max_people: 3 });
    const hab1 = await crearHabitacion(app, adminToken, {
      number: 101,
      roomtype_id: tipo.id,
      hotel_id: hotel.id,
    });
    const hab2 = await crearHabitacion(app, adminToken, {
      number: 102,
      roomtype_id: tipo.id,
      hotel_id: hotel.id,
    });

    const habRepetida = await request(app)
      .post("/api/rooms")
      .set(headers)
      .send({
        number: 101,
        floor: 1,
        capacity: 2,
        base_price: 180000,
        roomtype_id: tipo.id,
        hotel_id: hotel.id,
      });
    expect(habRepetida.status).toBe(409);

    const habEditRepetida = await request(app)
      .patch(`/api/rooms/${hab2.id}`)
      .set(headers)
      .send({ number: hab1.number });
    expect(habEditRepetida.status).toBe(409);

    const habOtroHotel = await request(app)
      .post("/api/rooms")
      .set(headers)
      .send({
        number: 101,
        floor: 1,
        capacity: 2,
        base_price: 180000,
        roomtype_id: tipo.id,
        hotel_id: otroHotel.id,
      });
    expect(habOtroHotel.status).toBe(201);

    // 2. Temporadas activas solapadas en el mismo hotel
    const temp1 = await crearTemporada(app, adminToken, {
      name: "Media",
      start_date: "2026-12-01",
      end_date: "2026-12-10",
      hotel_id: hotel.id,
    });
    const temp2 = await crearTemporada(app, adminToken, {
      name: "Alta",
      start_date: "2026-12-11",
      end_date: "2026-12-20",
      hotel_id: hotel.id,
    });

    const tempBordeSolapado = await request(app)
      .post("/api/seasons")
      .set(headers)
      .send({
        name: "Borde",
        start_date: "2026-12-10",
        end_date: "2026-12-12",
        price_multiplier: 1.5,
        hotel_id: hotel.id,
      });
    expect(tempBordeSolapado.status).toBe(409);

    const tempEditSolapada = await request(app)
      .patch(`/api/seasons/${temp2.id}`)
      .set(headers)
      .send({ start_date: "2026-12-05" });
    expect(tempEditSolapada.status).toBe(409);

    const tempOtroHotel = await request(app)
      .post("/api/seasons")
      .set(headers)
      .send({
        name: "Media Otro Hotel",
        start_date: "2026-12-01",
        end_date: "2026-12-10",
        price_multiplier: 1.2,
        hotel_id: otroHotel.id,
      });
    expect(tempOtroHotel.status).toBe(201);

    // 3. Una sola tarifa activa por (season_id, roomtype_id)
    const tarifa1 = await crearTarifa(app, adminToken, {
      season_id: temp1.id,
      roomtype_id: tipo.id,
      amount: 250000,
    });
    const tarifa2 = await crearTarifa(app, adminToken, {
      season_id: temp2.id,
      roomtype_id: tipo.id,
      amount: 320000,
    });

    const segundaTarifa = await request(app)
      .post("/api/rates")
      .set(headers)
      .send({
        amount: 260000,
        currency: "COP",
        refundable: true,
        season_id: temp1.id,
        roomtype_id: tipo.id,
      });
    expect(segundaTarifa.status).toBe(409);

    const editarAConflicto = await request(app)
      .patch(`/api/rates/${tarifa2.id}`)
      .set(headers)
      .send({ season_id: temp1.id });
    expect(editarAConflicto.status).toBe(409);

    await request(app).delete(`/api/rates/${tarifa1.id}`).set(headers);
    const reemplazoTarifa = await request(app)
      .post("/api/rates")
      .set(headers)
      .send({
        amount: 270000,
        currency: "COP",
        refundable: true,
        season_id: temp1.id,
        roomtype_id: tipo.id,
      });
    expect(reemplazoTarifa.status).toBe(201);

    // 4. Documento de cliente único por hotel
    const cli1 = await crearCliente(app, adminToken, {
      document: "CC-9001",
      hotel_id: hotel.id,
    });
    const cli2 = await crearCliente(app, adminToken, {
      document: "CC-9002",
      hotel_id: hotel.id,
    });

    const docRepetido = await request(app)
      .post("/api/clients")
      .set(headers)
      .send({
        first_name: "Luis",
        last_name: "Mora",
        document: cli1.document,
        hotel_id: hotel.id,
      });
    expect(docRepetido.status).toBe(409);

    const docEditRepetido = await request(app)
      .patch(`/api/clients/${cli2.id}`)
      .set(headers)
      .send({ document: cli1.document });
    expect(docEditRepetido.status).toBe(409);

    const docOtroHotel = await request(app)
      .post("/api/clients")
      .set(headers)
      .send({
        first_name: "Luis",
        last_name: "Mora",
        document: cli1.document,
        hotel_id: otroHotel.id,
      });
    expect(docOtroHotel.status).toBe(201);
  });

  it("responde 400 con fields ante validaciones inválidas y 404 si faltan referencias", async () => {
    const { accessToken: adminToken } = await crearAdminInicial();
    const headers = authHeaders(adminToken);

    const hotelInvalido = await request(app)
      .post("/api/hotels")
      .set(headers)
      .send({ name: "", address: "x", city: "x", country: "x", stars: 6 });
    expect(hotelInvalido.status).toBe(400);
    expect(hotelInvalido.body.fields).toMatchObject({
      name: expect.any(String),
      stars: expect.any(String),
    });

    const tipoInvalido = await request(app)
      .post("/api/room-types")
      .set(headers)
      .send({ name: "", max_people: 0 });
    expect(tipoInvalido.status).toBe(400);
    expect(tipoInvalido.body.fields).toMatchObject({
      name: expect.any(String),
      max_people: expect.any(String),
    });

    const habInvalida = await request(app)
      .post("/api/rooms")
      .set(headers)
      .send({ number: -1, floor: 1, capacity: 0, base_price: -50, roomtype_id: 1 });
    expect(habInvalida.status).toBe(400);
    expect(habInvalida.body.fields).toMatchObject({
      number: expect.any(String),
      capacity: expect.any(String),
      base_price: expect.any(String),
    });

    const tempInvalida = await request(app)
      .post("/api/seasons")
      .set(headers)
      .send({
        name: "Mala",
        start_date: "2027-02-10",
        end_date: "2027-02-05",
        price_multiplier: 0,
      });
    expect(tempInvalida.status).toBe(400);
    expect(tempInvalida.body.fields).toMatchObject({
      end_date: expect.any(String),
      price_multiplier: expect.any(String),
    });

    const tempFiltroInvalido = await request(app)
      .get("/api/seasons?from=2027-05-10&to=2027-05-01")
      .set(headers);
    expect(tempFiltroInvalido.status).toBe(400);
    expect(tempFiltroInvalido.body.fields).toHaveProperty("to");

    const tarifaInvalida = await request(app)
      .post("/api/rates")
      .set(headers)
      .send({ amount: -10, season_id: "abc", roomtype_id: 1 });
    expect(tarifaInvalida.status).toBe(400);
    expect(tarifaInvalida.body.fields).toMatchObject({
      amount: expect.any(String),
      season_id: expect.any(String),
    });

    const servicioInvalido = await request(app)
      .post("/api/services")
      .set(headers)
      .send({ name: "", price: -1 });
    expect(servicioInvalido.status).toBe(400);
    expect(servicioInvalido.body.fields).toMatchObject({
      name: expect.any(String),
      price: expect.any(String),
    });

    const clienteInvalido = await request(app)
      .post("/api/clients")
      .set(headers)
      .send({ first_name: "", last_name: "Ruiz", document: "", email: "mal-correo" });
    expect(clienteInvalido.status).toBe(400);
    expect(clienteInvalido.body.fields).toMatchObject({
      first_name: expect.any(String),
      document: expect.any(String),
      email: expect.any(String),
    });

    const paramInvalido = await request(app).get("/api/rooms/no-es-numero").set(headers);
    expect(paramInvalido.status).toBe(400);
    expect(paramInvalido.body.fields).toHaveProperty("id");

    const habSinTipo = await request(app)
      .post("/api/rooms")
      .set(headers)
      .send({ number: 999, floor: 1, capacity: 2, base_price: 100000, roomtype_id: 99999 });
    expect(habSinTipo.status).toBe(404);

    const tarifaSinSeason = await request(app)
      .post("/api/rates")
      .set(headers)
      .send({ amount: 100000, season_id: 99999, roomtype_id: 99999 });
    expect(tarifaSinSeason.status).toBe(404);

    for (const ruta of [
      "/api/hotels/99999",
      "/api/room-types/99999",
      "/api/rooms/99999",
      "/api/seasons/99999",
      "/api/rates/99999",
      "/api/services/99999",
      "/api/clients/99999",
    ]) {
      const res = await request(app).get(ruta).set(headers);
      expect(res.status).toBe(404);
    }
  });

  it("realiza DELETE lógico 204 y respeta el filtro ?status=INACTIVE en todo el catálogo", async () => {
    const { accessToken: adminToken } = await crearAdminInicial();
    const headers = authHeaders(adminToken);

    const hotelExtra = await crearHotel(app, adminToken, { name: "Hotel Borrable" });
    const tipo = await crearTipoHabitacion(app, adminToken);
    const hab = await crearHabitacion(app, adminToken, { roomtype_id: tipo.id });
    const temp = await crearTemporada(app, adminToken);
    const tarifa = await crearTarifa(app, adminToken, {
      season_id: temp.id,
      roomtype_id: tipo.id,
    });
    const serv = await crearServicio(app, adminToken);
    const cli = await crearCliente(app, adminToken);

    const recursos: Array<{ ruta: string; id: number }> = [
      { ruta: "/api/rates", id: tarifa.id },
      { ruta: "/api/seasons", id: temp.id },
      { ruta: "/api/rooms", id: hab.id },
      { ruta: "/api/room-types", id: tipo.id },
      { ruta: "/api/services", id: serv.id },
      { ruta: "/api/clients", id: cli.id },
      { ruta: "/api/hotels", id: hotelExtra.id },
    ];

    for (const { ruta, id } of recursos) {
      const del = await request(app).delete(`${ruta}/${id}`).set(headers);
      expect(del.status).toBe(204);

      const activos = await request(app).get(ruta).set(headers);
      expect(activos.status).toBe(200);
      expect(activos.body.some((item: { id: number }) => item.id === id)).toBe(false);

      const inactivos = await request(app).get(`${ruta}?status=INACTIVE`).set(headers);
      expect(inactivos.status).toBe(200);
      const encontrado = inactivos.body.find((item: { id: number }) => item.id === id);
      expect(encontrado).toBeDefined();
      expect(encontrado.status).toBe("INACTIVE");
    }
  });

  it("filtra listas por hotel_id, roomtype_id, season_id, from/to, category y q", async () => {
    const { hotel: hotelA, accessToken: adminToken } = await crearAdminInicial();
    const hotelB = await crearHotel(app, adminToken, { name: "Hotel B" });
    const headers = authHeaders(adminToken);

    const tipo1 = await crearTipoHabitacion(app, adminToken, { name: "Sencilla" });
    const tipo2 = await crearTipoHabitacion(app, adminToken, { name: "Suite" });

    const habA1 = await crearHabitacion(app, adminToken, {
      number: 201,
      hotel_id: hotelA.id,
      roomtype_id: tipo1.id,
    });
    await crearHabitacion(app, adminToken, {
      number: 202,
      hotel_id: hotelA.id,
      roomtype_id: tipo2.id,
    });
    const habB1 = await crearHabitacion(app, adminToken, {
      number: 301,
      hotel_id: hotelB.id,
      roomtype_id: tipo1.id,
    });

    const roomsFiltradas = await request(app)
      .get(`/api/rooms?hotel_id=${hotelA.id}&roomtype_id=${tipo1.id}`)
      .set(headers);
    expect(roomsFiltradas.status).toBe(200);
    expect(roomsFiltradas.body.map((r: { id: number }) => r.id)).toEqual([habA1.id]);
    expect(roomsFiltradas.body[0].roomtype.name).toBe("Sencilla");

    const roomsHotelB = await request(app)
      .get(`/api/rooms?hotel_id=${hotelB.id}`)
      .set(headers);
    expect(roomsHotelB.body.map((r: { id: number }) => r.id)).toEqual([habB1.id]);

    const tempEne = await crearTemporada(app, adminToken, {
      name: "Enero",
      start_date: "2027-01-01",
      end_date: "2027-01-15",
      hotel_id: hotelA.id,
    });
    const tempMar = await crearTemporada(app, adminToken, {
      name: "Marzo",
      start_date: "2027-03-01",
      end_date: "2027-03-15",
      hotel_id: hotelA.id,
    });
    const tempHotelB = await crearTemporada(app, adminToken, {
      name: "Enero B",
      start_date: "2027-01-05",
      end_date: "2027-01-20",
      hotel_id: hotelB.id,
    });

    const seasonsRango = await request(app)
      .get(`/api/seasons?hotel_id=${hotelA.id}&from=2027-01-10&to=2027-02-01`)
      .set(headers);
    expect(seasonsRango.status).toBe(200);
    expect(seasonsRango.body.map((s: { id: number }) => s.id)).toEqual([tempEne.id]);

    const tarifaA1 = await crearTarifa(app, adminToken, {
      season_id: tempEne.id,
      roomtype_id: tipo1.id,
      amount: 210000,
    });
    await crearTarifa(app, adminToken, {
      season_id: tempMar.id,
      roomtype_id: tipo2.id,
      amount: 420000,
    });
    await crearTarifa(app, adminToken, {
      season_id: tempHotelB.id,
      roomtype_id: tipo1.id,
      amount: 230000,
    });

    const ratesFiltradas = await request(app)
      .get(`/api/rates?hotel_id=${hotelA.id}&season_id=${tempEne.id}&roomtype_id=${tipo1.id}`)
      .set(headers);
    expect(ratesFiltradas.status).toBe(200);
    expect(ratesFiltradas.body.map((r: { id: number }) => r.id)).toEqual([tarifaA1.id]);
    expect(ratesFiltradas.body[0].season.id).toBe(tempEne.id);
    expect(ratesFiltradas.body[0].roomtype.id).toBe(tipo1.id);

    const servSpa = await crearServicio(app, adminToken, {
      name: "Masaje",
      category: "bienestar",
      price: 90000,
    });
    await crearServicio(app, adminToken, {
      name: "Cena",
      category: "alimentos",
      price: 55000,
    });

    const serviciosSpa = await request(app)
      .get("/api/services?category=bienestar")
      .set(headers);
    expect(serviciosSpa.status).toBe(200);
    expect(serviciosSpa.body.map((s: { id: number }) => s.id)).toEqual([servSpa.id]);

    const cli1 = await crearCliente(app, adminToken, {
      first_name: "Valeria",
      last_name: "Gomez",
      document: "CC-7788",
      email: "valeria@pruebas.posada.local",
      hotel_id: hotelA.id,
    });
    await crearCliente(app, adminToken, {
      first_name: "Andres",
      last_name: "Pena",
      document: "CC-1122",
      email: "andres@pruebas.posada.local",
      hotel_id: hotelA.id,
    });
    await crearCliente(app, adminToken, {
      first_name: "Valeria",
      last_name: "Externa",
      document: "CC-9999",
      email: "otra@pruebas.posada.local",
      hotel_id: hotelB.id,
    });

    for (const q of ["Valeria", "Gomez", "7788", "valeria@pruebas"]) {
      const busqueda = await request(app)
        .get(`/api/clients?hotel_id=${hotelA.id}&q=${encodeURIComponent(q)}`)
        .set(headers);
      expect(busqueda.status).toBe(200);
      expect(busqueda.body.map((c: { id: number }) => c.id)).toEqual([cli1.id]);
    }
  });

  it("recepción lee catálogo, escribe clientes de su hotel y recibe 403 al escribir en el resto", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const { accessToken: recepToken } = await crearUsuarioConToken({
      rol: "recepcion",
      hotelId: hotel.id,
    });
    const recepHeaders = authHeaders(recepToken);

    const tipo = await crearTipoHabitacion(app, adminToken);
    const hab = await crearHabitacion(app, adminToken, {
      hotel_id: hotel.id,
      roomtype_id: tipo.id,
    });
    const temp = await crearTemporada(app, adminToken, { hotel_id: hotel.id });
    const tarifa = await crearTarifa(app, adminToken, {
      season_id: temp.id,
      roomtype_id: tipo.id,
    });
    const serv = await crearServicio(app, adminToken);

    for (const rutaLectura of [
      "/api/hotels",
      `/api/hotels/${hotel.id}`,
      "/api/room-types",
      `/api/room-types/${tipo.id}`,
      "/api/rooms",
      `/api/rooms/${hab.id}`,
      "/api/seasons",
      `/api/seasons/${temp.id}`,
      "/api/rates",
      `/api/rates/${tarifa.id}`,
      "/api/services",
      `/api/services/${serv.id}`,
    ]) {
      const res = await request(app).get(rutaLectura).set(recepHeaders);
      expect(res.status, `GET ${rutaLectura}`).toBe(200);
    }

    const escriturasProhibidas: Array<() => request.Test> = [
      () => request(app).post("/api/hotels").send({ name: "X" }),
      () => request(app).patch(`/api/hotels/${hotel.id}`).send({ name: "X" }),
      () => request(app).delete(`/api/hotels/${hotel.id}`),
      () => request(app).post("/api/room-types").send({ name: "X", max_people: 2 }),
      () => request(app).patch(`/api/room-types/${tipo.id}`).send({ name: "X" }),
      () => request(app).delete(`/api/room-types/${tipo.id}`),
      () =>
        request(app).post("/api/rooms").send({
          number: 901,
          floor: 1,
          capacity: 2,
          base_price: 100000,
          roomtype_id: tipo.id,
        }),
      () => request(app).patch(`/api/rooms/${hab.id}`).send({ floor: 2 }),
      () => request(app).delete(`/api/rooms/${hab.id}`),
      () =>
        request(app).post("/api/seasons").send({
          name: "X",
          start_date: "2029-01-01",
          end_date: "2029-01-05",
          price_multiplier: 1.1,
        }),
      () => request(app).patch(`/api/seasons/${temp.id}`).send({ name: "X" }),
      () => request(app).delete(`/api/seasons/${temp.id}`),
      () =>
        request(app).post("/api/rates").send({
          amount: 100000,
          season_id: temp.id,
          roomtype_id: tipo.id,
        }),
      () => request(app).patch(`/api/rates/${tarifa.id}`).send({ amount: 110000 }),
      () => request(app).delete(`/api/rates/${tarifa.id}`),
      () => request(app).post("/api/services").send({ name: "X", price: 10000 }),
      () => request(app).patch(`/api/services/${serv.id}`).send({ price: 12000 }),
      () => request(app).delete(`/api/services/${serv.id}`),
    ];

    for (const peticion of escriturasProhibidas) {
      const res = await peticion().set(recepHeaders);
      expect(res.status).toBe(403);
    }

    const clienteCreado = await request(app)
      .post("/api/clients")
      .set(recepHeaders)
      .send({
        first_name: "Sofía",
        last_name: "Cárdenas",
        document: "CC-5555",
      });
    expect(clienteCreado.status).toBe(201);
    expect(clienteCreado.body.hotel_id).toBe(hotel.id);

    const clienteEditado = await request(app)
      .patch(`/api/clients/${clienteCreado.body.id}`)
      .set(recepHeaders)
      .send({ phone: "3109998877" });
    expect(clienteEditado.status).toBe(200);
    expect(clienteEditado.body.phone).toBe("3109998877");

    const clienteBorrado = await request(app)
      .delete(`/api/clients/${clienteCreado.body.id}`)
      .set(recepHeaders);
    expect(clienteBorrado.status).toBe(204);
  });

  it("aísla recursos por hotel devolviendo 404 a usuarios de otro hotel", async () => {
    const { hotel: hotelA, accessToken: adminToken } = await crearAdminInicial();
    const hotelB = await crearHotel(app, adminToken, { name: "Hotel B" });
    const tipo = await crearTipoHabitacion(app, adminToken);

    const habB = await crearHabitacion(app, adminToken, {
      hotel_id: hotelB.id,
      roomtype_id: tipo.id,
    });
    const tempB = await crearTemporada(app, adminToken, { hotel_id: hotelB.id });
    const tarifaB = await crearTarifa(app, adminToken, {
      season_id: tempB.id,
      roomtype_id: tipo.id,
    });
    const cliB = await crearCliente(app, adminToken, { hotel_id: hotelB.id });

    const { accessToken: recepAToken } = await crearUsuarioConToken({
      rol: "recepcion",
      hotelId: hotelA.id,
    });
    const recepA = authHeaders(recepAToken);

    const hotelesVisibles = await request(app).get("/api/hotels").set(recepA);
    expect(hotelesVisibles.status).toBe(200);
    expect(hotelesVisibles.body.map((h: { id: number }) => h.id)).toEqual([hotelA.id]);

    for (const rutaAjena of [
      `/api/hotels/${hotelB.id}`,
      `/api/rooms/${habB.id}`,
      `/api/seasons/${tempB.id}`,
      `/api/rates/${tarifaB.id}`,
      `/api/clients/${cliB.id}`,
    ]) {
      const res = await request(app).get(rutaAjena).set(recepA);
      expect(res.status, `GET ${rutaAjena}`).toBe(404);
    }

    expect(
      (await request(app).patch(`/api/clients/${cliB.id}`).set(recepA).send({ phone: "300" }))
        .status,
    ).toBe(404);
    expect((await request(app).delete(`/api/clients/${cliB.id}`).set(recepA)).status).toBe(404);

    // ?hotel_id= de otro hotel se ignora para recepción
    const roomsConQuery = await request(app)
      .get(`/api/rooms?hotel_id=${hotelB.id}`)
      .set(recepA);
    expect(roomsConQuery.status).toBe(200);
    expect(roomsConQuery.body).toEqual([]);
  });
});
