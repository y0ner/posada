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
  crearReserva,
  crearServicio,
  crearTarifa,
  crearTemporada,
  crearTipoHabitacion,
} from "../helpers/datos";
import { crearUsuarioConToken } from "../helpers/sesion";

describe("HTTP /api/reservations", () => {
  let app: Application;

  beforeEach(async () => {
    app = await prepararApp();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it("cotiza estancia en dos temporadas con desglose: tarifa fija vs multiplicador vs precio base", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const headers = authHeaders(adminToken);

    const tipo = await crearTipoHabitacion(app, adminToken, { max_people: 4 });
    const hab = await crearHabitacion(app, adminToken, {
      hotel_id: hotel.id,
      roomtype_id: tipo.id,
      base_price: 200000,
      capacity: 4,
    });

    const tempConTarifa = await crearTemporada(app, adminToken, {
      name: "Temporada Media",
      start_date: "2026-12-10",
      end_date: "2026-12-12",
      price_multiplier: 1.5,
      hotel_id: hotel.id,
    });
    const tempSinTarifa = await crearTemporada(app, adminToken, {
      name: "Temporada Alta",
      start_date: "2026-12-13",
      end_date: "2026-12-15",
      price_multiplier: 1.4,
      hotel_id: hotel.id,
    });
    const tarifa = await crearTarifa(app, adminToken, {
      season_id: tempConTarifa.id,
      roomtype_id: tipo.id,
      amount: 320000,
      currency: "COP",
    });

    // Noches: 11, 12 (tarifa 320k), 13, 14, 15 (base*1.4 = 280k), 16 (base 200k)
    const q = await request(app)
      .get(
        `/api/reservations/quote?room_id=${hab.id}&start_date=2026-12-11&end_date=2026-12-17&number_of_guests=2`,
      )
      .set(headers);

    expect(q.status).toBe(200);
    expect(q.body).toEqual({
      available: true,
      conflicts: [],
      nights: 6,
      room_amount: 320000 * 2 + 280000 * 3 + 200000,
      currency: "COP",
      breakdown: [
        { date: "2026-12-11", amount: 320000, season_id: tempConTarifa.id, rate_id: tarifa.id },
        { date: "2026-12-12", amount: 320000, season_id: tempConTarifa.id, rate_id: tarifa.id },
        { date: "2026-12-13", amount: 280000, season_id: tempSinTarifa.id, rate_id: null },
        { date: "2026-12-14", amount: 280000, season_id: tempSinTarifa.id, rate_id: null },
        { date: "2026-12-15", amount: 280000, season_id: tempSinTarifa.id, rate_id: null },
        { date: "2026-12-16", amount: 200000, season_id: null, rate_id: null },
      ],
    });

    // Si se desactiva la tarifa, vuelve al multiplicador; si se desactiva la temporada, al precio base
    await request(app).delete(`/api/rates/${tarifa.id}`).set(headers);
    const sinTarifa = await request(app)
      .get(
        `/api/reservations/quote?room_id=${hab.id}&start_date=2026-12-11&end_date=2026-12-13&number_of_guests=2`,
      )
      .set(headers);
    expect(sinTarifa.status).toBe(200);
    expect(sinTarifa.body.room_amount).toBe(300000 * 2);
    expect(sinTarifa.body.breakdown[0]).toEqual({
      date: "2026-12-11",
      amount: 300000,
      season_id: tempConTarifa.id,
      rate_id: null,
    });

    await request(app).delete(`/api/seasons/${tempConTarifa.id}`).set(headers);
    const sinTemp = await request(app)
      .get(
        `/api/reservations/quote?room_id=${hab.id}&start_date=2026-12-11&end_date=2026-12-13&number_of_guests=2`,
      )
      .set(headers);
    expect(sinTemp.status).toBe(200);
    expect(sinTemp.body.room_amount).toBe(200000 * 2);
    expect(sinTemp.body.breakdown[0].season_id).toBeNull();
  });

  it("rechaza doble reserva con 409, permite salida igual a llegada y soporta exclude_id en quote", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const headers = authHeaders(adminToken);

    const cli = await crearCliente(app, adminToken, { hotel_id: hotel.id });
    const hab = await crearHabitacion(app, adminToken, { hotel_id: hotel.id });

    const r1 = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-02-10",
      end_date: "2027-02-15",
      number_of_guests: 2,
    });

    const quoteChoca = await request(app)
      .get(
        `/api/reservations/quote?room_id=${hab.id}&start_date=2027-02-14&end_date=2027-02-16&number_of_guests=1`,
      )
      .set(headers);
    expect(quoteChoca.status).toBe(200);
    expect(quoteChoca.body.available).toBe(false);
    expect(quoteChoca.body.conflicts).toEqual([
      { id: r1.id, start_date: "2027-02-10", end_date: "2027-02-15", status: "PENDING" },
    ]);

    const quoteExcluyendo = await request(app)
      .get(
        `/api/reservations/quote?room_id=${hab.id}&start_date=2027-02-14&end_date=2027-02-16&number_of_guests=1&exclude_id=${r1.id}`,
      )
      .set(headers);
    expect(quoteExcluyendo.status).toBe(200);
    expect(quoteExcluyendo.body.available).toBe(true);
    expect(quoteExcluyendo.body.conflicts).toEqual([]);

    const solape = await request(app)
      .post("/api/reservations")
      .set(headers)
      .send({
        client_id: cli.id,
        room_id: hab.id,
        start_date: "2027-02-12",
        end_date: "2027-02-16",
        number_of_guests: 1,
      });
    expect(solape.status).toBe(409);

    const llegadaIgualSalida = await request(app)
      .post("/api/reservations")
      .set(headers)
      .send({
        client_id: cli.id,
        room_id: hab.id,
        start_date: "2027-02-15",
        end_date: "2027-02-18",
        number_of_guests: 1,
      });
    expect(llegadaIgualSalida.status).toBe(201);

    const salidaIgualLlegada = await request(app)
      .post("/api/reservations")
      .set(headers)
      .send({
        client_id: cli.id,
        room_id: hab.id,
        start_date: "2027-02-07",
        end_date: "2027-02-10",
        number_of_guests: 1,
      });
    expect(salidaIgualLlegada.status).toBe(201);

    // Al cancelar la reserva, esas fechas vuelven a estar disponibles
    await request(app).post(`/api/reservations/${r1.id}/cancel`).set(headers);
    const trasCancelar = await request(app)
      .post("/api/reservations")
      .set(headers)
      .send({
        client_id: cli.id,
        room_id: hab.id,
        start_date: "2027-02-10",
        end_date: "2027-02-15",
        number_of_guests: 1,
      });
    expect(trasCancelar.status).toBe(201);
  });

  it("valida 400 con huéspedes sobre la capacidad efectiva y fechas inválidas, y 409 con recursos inactivos o de otro hotel", async () => {
    const { hotel: hotelA, accessToken: adminToken } = await crearAdminInicial();
    const hotelB = await crearHotel(app, adminToken, { name: "Hotel B" });
    const headers = authHeaders(adminToken);

    const tipoCap2 = await crearTipoHabitacion(app, adminToken, { max_people: 2 });
    const habLimitadaPorTipo = await crearHabitacion(app, adminToken, {
      hotel_id: hotelA.id,
      roomtype_id: tipoCap2.id,
      capacity: 5,
    });
    const tipoCap5 = await crearTipoHabitacion(app, adminToken, { max_people: 5 });
    const habLimitadaPorRoom = await crearHabitacion(app, adminToken, {
      hotel_id: hotelA.id,
      roomtype_id: tipoCap5.id,
      capacity: 2,
    });
    const cli = await crearCliente(app, adminToken, { hotel_id: hotelA.id });

    // Supera min(capacity, max_people) en quote y en POST
    const quoteExceso = await request(app)
      .get(
        `/api/reservations/quote?room_id=${habLimitadaPorTipo.id}&start_date=2027-04-01&end_date=2027-04-03&number_of_guests=3`,
      )
      .set(headers);
    expect(quoteExceso.status).toBe(400);
    expect(quoteExceso.body.fields).toHaveProperty("number_of_guests");

    const postExcesoTipo = await request(app)
      .post("/api/reservations")
      .set(headers)
      .send({
        client_id: cli.id,
        room_id: habLimitadaPorTipo.id,
        start_date: "2027-04-01",
        end_date: "2027-04-03",
        number_of_guests: 3,
      });
    expect(postExcesoTipo.status).toBe(400);
    expect(postExcesoTipo.body.fields).toHaveProperty("number_of_guests");

    const postExcesoRoom = await request(app)
      .post("/api/reservations")
      .set(headers)
      .send({
        client_id: cli.id,
        room_id: habLimitadaPorRoom.id,
        start_date: "2027-04-01",
        end_date: "2027-04-03",
        number_of_guests: 3,
      });
    expect(postExcesoRoom.status).toBe(400);
    expect(postExcesoRoom.body.fields).toHaveProperty("number_of_guests");

    const fechasIguales = await request(app)
      .post("/api/reservations")
      .set(headers)
      .send({
        client_id: cli.id,
        room_id: habLimitadaPorRoom.id,
        start_date: "2027-04-05",
        end_date: "2027-04-05",
        number_of_guests: 1,
      });
    expect(fechasIguales.status).toBe(400);
    expect(fechasIguales.body.fields).toHaveProperty("end_date");

    // Cliente y habitación de hoteles distintos -> 409
    const habB = await crearHabitacion(app, adminToken, { hotel_id: hotelB.id });
    const cruceHoteles = await request(app)
      .post("/api/reservations")
      .set(headers)
      .send({
        client_id: cli.id,
        room_id: habB.id,
        start_date: "2027-04-01",
        end_date: "2027-04-03",
        number_of_guests: 1,
      });
    expect(cruceHoteles.status).toBe(409);

    // Habitación o cliente INACTIVE -> 409
    const habInactiva = await crearHabitacion(app, adminToken, {
      hotel_id: hotelA.id,
      status: "INACTIVE",
    });
    const conHabInactiva = await request(app)
      .post("/api/reservations")
      .set(headers)
      .send({
        client_id: cli.id,
        room_id: habInactiva.id,
        start_date: "2027-04-01",
        end_date: "2027-04-03",
        number_of_guests: 1,
      });
    expect(conHabInactiva.status).toBe(409);

    const cliInactivo = await crearCliente(app, adminToken, {
      hotel_id: hotelA.id,
      status: "INACTIVE",
    });
    const conCliInactivo = await request(app)
      .post("/api/reservations")
      .set(headers)
      .send({
        client_id: cliInactivo.id,
        room_id: habLimitadaPorRoom.id,
        start_date: "2027-04-01",
        end_date: "2027-04-03",
        number_of_guests: 1,
      });
    expect(conCliInactivo.status).toBe(409);
  });

  it("PATCH recalcula estancia y conserva los servicios, y rechaza edición fuera de PENDING/CONFIRMED", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const headers = authHeaders(adminToken);

    const hab = await crearHabitacion(app, adminToken, {
      hotel_id: hotel.id,
      base_price: 150000,
      capacity: 3,
    });
    const cli = await crearCliente(app, adminToken, { hotel_id: hotel.id });
    const serv = await crearServicio(app, adminToken, { price: 30000 });

    const reserva = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-06-01",
      end_date: "2027-06-03",
      number_of_guests: 2,
    });
    expect(reserva.room_amount).toBe(300000);

    const item = await request(app)
      .post(`/api/reservations/${reserva.id}/services`)
      .set(headers)
      .send({ service_id: serv.id, quantity: 2 });
    expect(item.status).toBe(201);

    // Extiende estancia a 4 noches (4 * 150000 = 600000) conservando 60000 de servicios
    const editada = await request(app)
      .patch(`/api/reservations/${reserva.id}`)
      .set(headers)
      .send({ end_date: "2027-06-05", notes: "Llegada tarde" });
    expect(editada.status).toBe(200);
    expect(editada.body.nights).toBe(4);
    expect(editada.body.room_amount).toBe(600000);
    expect(editada.body.services_amount).toBe(60000);
    expect(editada.body.total_amount).toBe(660000);
    expect(editada.body.balance).toBe(660000);

    const detalle = await request(app)
      .get(`/api/reservations/${reserva.id}`)
      .set(headers);
    expect(detalle.status).toBe(200);
    expect(detalle.body.services).toHaveLength(1);
    expect(detalle.body.services[0].id).toBe(item.body.id);

    // Validación de fecha en PATCH cuando solo se envía end_date
    const fechaInvalida = await request(app)
      .patch(`/api/reservations/${reserva.id}`)
      .set(headers)
      .send({ end_date: "2027-06-01" });
    expect(fechaInvalida.status).toBe(400);

    // Otra reserva bloquea mover las fechas encima
    await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-06-10",
      end_date: "2027-06-12",
      number_of_guests: 1,
    });
    const editSolape = await request(app)
      .patch(`/api/reservations/${reserva.id}`)
      .set(headers)
      .send({ start_date: "2027-06-09", end_date: "2027-06-11" });
    expect(editSolape.status).toBe(409);

    // En CHECKED_IN ya no se puede editar
    await request(app).post(`/api/reservations/${reserva.id}/check-in`).set(headers).send({});
    const editEnCheckin = await request(app)
      .patch(`/api/reservations/${reserva.id}`)
      .set(headers)
      .send({ notes: "No debe" });
    expect(editEnCheckin.status).toBe(409);
  });

  it("aplica transiciones válidas, rechaza transiciones inválidas 409 y no cancela con pagos activos", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const headers = authHeaders(adminToken);

    const hab = await crearHabitacion(app, adminToken, {
      hotel_id: hotel.id,
      base_price: 100000,
    });
    const cli = await crearCliente(app, adminToken, { hotel_id: hotel.id });

    const r1 = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-07-01",
      end_date: "2027-07-03",
    });

    const confirmada = await request(app)
      .post(`/api/reservations/${r1.id}/confirm`)
      .set(headers);
    expect(confirmada.status).toBe(200);
    expect(confirmada.body.status).toBe("CONFIRMED");

    // CONFIRMED -> CONFIRMED inválido
    const reconfirmar = await request(app)
      .post(`/api/reservations/${r1.id}/confirm`)
      .set(headers);
    expect(reconfirmar.status).toBe(409);

    // Pago activo impide cancelar -> 409
    const pago = await request(app)
      .post("/api/payments")
      .set(headers)
      .send({ reservation_id: r1.id, amount: 50000, method: "CASH" });
    expect(pago.status).toBe(201);

    const cancelarConPago = await request(app)
      .post(`/api/reservations/${r1.id}/cancel`)
      .set(headers);
    expect(cancelarConPago.status).toBe(409);

    // Tras anular el pago sí se puede cancelar
    await request(app).post(`/api/payments/${pago.body.id}/void`).set(headers);
    const cancelada = await request(app)
      .post(`/api/reservations/${r1.id}/cancel`)
      .set(headers);
    expect(cancelada.status).toBe(200);
    expect(cancelada.body.status).toBe("CANCELLED");

    // Desde CANCELLED no se puede confirmar ni volver a cancelar
    expect(
      (await request(app).post(`/api/reservations/${r1.id}/confirm`).set(headers)).status,
    ).toBe(409);
    expect(
      (await request(app).post(`/api/reservations/${r1.id}/cancel`).set(headers)).status,
    ).toBe(409);

    // Desde CHECKED_IN no se puede confirmar ni cancelar
    const r2 = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-07-05",
      end_date: "2027-07-07",
    });
    await request(app).post(`/api/reservations/${r2.id}/check-in`).set(headers).send({});

    expect(
      (await request(app).post(`/api/reservations/${r2.id}/confirm`).set(headers)).status,
    ).toBe(409);
    expect(
      (await request(app).post(`/api/reservations/${r2.id}/cancel`).set(headers)).status,
    ).toBe(409);
  });

  it("consulta availability considerando ocupación, capacidad, habitaciones inactivas y reservas contiguas", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const headers = authHeaders(adminToken);

    const tipo = await crearTipoHabitacion(app, adminToken, { max_people: 4 });
    const habLibre = await crearHabitacion(app, adminToken, {
      number: 101,
      hotel_id: hotel.id,
      roomtype_id: tipo.id,
      capacity: 4,
      base_price: 200000,
    });
    const habOcupada = await crearHabitacion(app, adminToken, {
      number: 102,
      hotel_id: hotel.id,
      roomtype_id: tipo.id,
      capacity: 4,
      base_price: 200000,
    });
    const habPequena = await crearHabitacion(app, adminToken, {
      number: 103,
      hotel_id: hotel.id,
      roomtype_id: tipo.id,
      capacity: 1,
      base_price: 150000,
    });
    await crearHabitacion(app, adminToken, {
      number: 104,
      hotel_id: hotel.id,
      roomtype_id: tipo.id,
      capacity: 4,
      status: "INACTIVE",
    });

    const cli = await crearCliente(app, adminToken, { hotel_id: hotel.id });

    // habOcupada ocupada del 10 al 15
    await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: habOcupada.id,
      start_date: "2027-08-10",
      end_date: "2027-08-15",
      number_of_guests: 1,
    });
    // habLibre ocupada hasta el 12 (contigua a [12, 14) -> disponible)
    await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: habLibre.id,
      start_date: "2027-08-09",
      end_date: "2027-08-12",
      number_of_guests: 1,
    });

    const disp = await request(app)
      .get("/api/reservations/availability?start_date=2027-08-12&end_date=2027-08-14&number_of_guests=2")
      .set(headers);
    expect(disp.status).toBe(200);
    expect(disp.body).toHaveLength(1);
    expect(disp.body[0].room.id).toBe(habLibre.id);
    expect(disp.body[0].nights).toBe(2);
    expect(disp.body[0].room_amount).toBe(400000);

    // Con 1 huésped incluye también habPequena
    const disp1 = await request(app)
      .get("/api/reservations/availability?start_date=2027-08-12&end_date=2027-08-14&number_of_guests=1")
      .set(headers);
    expect(disp1.status).toBe(200);
    expect(disp1.body.map((item: { room: { id: number } }) => item.room.id)).toEqual([
      habLibre.id,
      habPequena.id,
    ]);

    const rangoInvalido = await request(app)
      .get("/api/reservations/availability?start_date=2027-08-14&end_date=2027-08-14")
      .set(headers);
    expect(rangoInvalido.status).toBe(400);
  });

  it("filtra reservas en GET /api/reservations y aísla por hotel devolviendo 404", async () => {
    const { hotel: hotelA, accessToken: adminToken } = await crearAdminInicial();
    const hotelB = await crearHotel(app, adminToken, { name: "Hotel B" });

    const { accessToken: recepAToken } = await crearUsuarioConToken({
      rol: "recepcion",
      hotelId: hotelA.id,
    });
    const recepA = authHeaders(recepAToken);
    const admin = authHeaders(adminToken);

    const cliA = await crearCliente(app, adminToken, { hotel_id: hotelA.id });
    const habA = await crearHabitacion(app, adminToken, { hotel_id: hotelA.id });
    const resActiva = await crearReserva(app, adminToken, {
      client_id: cliA.id,
      room_id: habA.id,
      start_date: "2027-09-01",
      end_date: "2027-09-04",
    });
    const resCancelada = await crearReserva(app, adminToken, {
      client_id: cliA.id,
      room_id: habA.id,
      start_date: "2027-09-10",
      end_date: "2027-09-12",
    });
    await request(app).post(`/api/reservations/${resCancelada.id}/cancel`).set(admin);

    const resB = await crearReserva(app, adminToken, { hotel_id: hotelB.id });

    // Por defecto excluye CANCELLED
    const lista = await request(app).get("/api/reservations").set(recepA);
    expect(lista.status).toBe(200);
    expect(lista.body.map((r: { id: number }) => r.id)).toEqual([resActiva.id]);

    const soloCanceladas = await request(app)
      .get("/api/reservations?status=CANCELLED")
      .set(recepA);
    expect(soloCanceladas.body.map((r: { id: number }) => r.id)).toEqual([resCancelada.id]);

    const rangoCruzado = await request(app)
      .get("/api/reservations?from=2027-09-02&to=2027-09-03")
      .set(recepA);
    expect(rangoCruzado.body.map((r: { id: number }) => r.id)).toEqual([resActiva.id]);

    const filtroInvalido = await request(app)
      .get("/api/reservations?from=2027-09-10&to=2027-09-01")
      .set(recepA);
    expect(filtroInvalido.status).toBe(400);

    // Aislamiento de hotel B para recepción del hotel A -> 404
    expect((await request(app).get(`/api/reservations/${resB.id}`).set(recepA)).status).toBe(404);
    expect(
      (await request(app).patch(`/api/reservations/${resB.id}`).set(recepA).send({ notes: "x" }))
        .status,
    ).toBe(404);
    expect(
      (await request(app).post(`/api/reservations/${resB.id}/confirm`).set(recepA)).status,
    ).toBe(404);
    expect(
      (await request(app).post(`/api/reservations/${resB.id}/cancel`).set(recepA)).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .get(
            `/api/reservations/quote?room_id=${resB.room_id}&start_date=2027-09-01&end_date=2027-09-03&number_of_guests=1`,
          )
          .set(recepA)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .get(
            `/api/reservations/quote?room_id=${habA.id}&start_date=2027-09-03&end_date=2027-09-03&number_of_guests=1`,
          )
          .set(recepA)
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post("/api/reservations")
          .set(recepA)
          .send({
            client_id: cliA.id,
            room_id: resB.room_id,
            start_date: "2027-09-20",
            end_date: "2027-09-22",
            number_of_guests: 1,
          })
      ).status,
    ).toBe(404);
  });
});
