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
} from "../helpers/datos";
import { crearUsuarioConToken } from "../helpers/sesion";

describe("HTTP Estadía (check-in, check-out y servicios de reserva)", () => {
  let app: Application;

  beforeEach(async () => {
    app = await prepararApp();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it("permite check-in desde PENDING o CONFIRMED y rechaza doble check-in o desde estados inválidos con 409", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const { accessToken: recepToken } = await crearUsuarioConToken({
      rol: "recepcion",
      hotelId: hotel.id,
    });
    const recep = authHeaders(recepToken);

    const cli = await crearCliente(app, adminToken, { hotel_id: hotel.id });
    const hab = await crearHabitacion(app, adminToken, {
      hotel_id: hotel.id,
      base_price: 100000,
    });

    // Desde PENDING
    const rPending = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-08-01",
      end_date: "2027-08-02",
      status: "PENDING",
    });
    const ci1 = await request(app)
      .post(`/api/reservations/${rPending.id}/check-in`)
      .set(recep)
      .send({ observation: "Sin novedad" });
    expect(ci1.status).toBe(201);
    expect(ci1.body.reservation_id).toBe(rPending.id);

    // Doble check-in -> 409
    const ciRepetido = await request(app)
      .post(`/api/reservations/${rPending.id}/check-in`)
      .set(recep)
      .send({});
    expect(ciRepetido.status).toBe(409);

    // Desde CONFIRMED
    const rConfirmed = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-08-05",
      end_date: "2027-08-06",
      status: "CONFIRMED",
    });
    const ci2 = await request(app)
      .post(`/api/reservations/${rConfirmed.id}/check-in`)
      .set(recep)
      .send({});
    expect(ci2.status).toBe(201);

    // Desde CANCELLED -> 409
    const rCancelada = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-08-10",
      end_date: "2027-08-11",
    });
    await request(app).post(`/api/reservations/${rCancelada.id}/cancel`).set(recep);
    const ciCancelada = await request(app)
      .post(`/api/reservations/${rCancelada.id}/check-in`)
      .set(recep)
      .send({});
    expect(ciCancelada.status).toBe(409);

    // Hora inválida -> 400
    const rOtra = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-08-15",
      end_date: "2027-08-16",
    });
    const horaInvalida = await request(app)
      .post(`/api/reservations/${rOtra.id}/check-in`)
      .set(recep)
      .send({ time: "no-es-fecha" });
    expect(horaInvalida.status).toBe(400);
  });

  it("bloquea check-out con saldo pendiente 409, permite check-out pagado 201 y lista checkins/checkouts", async () => {
    const { hotel: hotelA, accessToken: adminToken } = await crearAdminInicial();
    const hotelB = await crearHotel(app, adminToken, { name: "Hotel B" });
    const { accessToken: recepToken } = await crearUsuarioConToken({
      rol: "recepcion",
      hotelId: hotelA.id,
    });
    const recep = authHeaders(recepToken);

    const cli = await crearCliente(app, adminToken, { hotel_id: hotelA.id });
    const hab = await crearHabitacion(app, adminToken, {
      hotel_id: hotelA.id,
      base_price: 200000,
    });
    const reserva = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-09-01",
      end_date: "2027-09-03",
      status: "CONFIRMED",
    });

    // Check-out antes de check-in -> 409
    const coSinCheckin = await request(app)
      .post(`/api/reservations/${reserva.id}/check-out`)
      .set(recep)
      .send({});
    expect(coSinCheckin.status).toBe(409);

    await request(app)
      .post(`/api/reservations/${reserva.id}/check-in`)
      .set(recep)
      .send({ time: "2027-09-01T15:00:00.000Z" });

    // Check-out con saldo pendiente -> 409 con mensaje del contrato
    const coConSaldo = await request(app)
      .post(`/api/reservations/${reserva.id}/check-out`)
      .set(recep)
      .send({});
    expect(coConSaldo.status).toBe(409);
    expect(coConSaldo.body).toEqual({ error: "Saldo pendiente: 400000" });

    // Paga el saldo completo y hace check-out -> 201
    await request(app)
      .post("/api/payments")
      .set(recep)
      .send({ reservation_id: reserva.id, amount: 400000, method: "CASH" });

    const coPagado = await request(app)
      .post(`/api/reservations/${reserva.id}/check-out`)
      .set(recep)
      .send({ time: "2027-09-03T11:00:00.000Z", observation: "Todo ok" });
    expect(coPagado.status).toBe(201);
    expect(coPagado.body.reservation_id).toBe(reserva.id);

    // Segundo check-out y check-in tras check-out -> 409
    expect(
      (await request(app).post(`/api/reservations/${reserva.id}/check-out`).set(recep).send({}))
        .status,
    ).toBe(409);
    expect(
      (await request(app).post(`/api/reservations/${reserva.id}/check-in`).set(recep).send({}))
        .status,
    ).toBe(409);

    const detalle = await request(app).get(`/api/reservations/${reserva.id}`).set(recep);
    expect(detalle.body.status).toBe("CHECKED_OUT");
    expect(detalle.body.checkin).toBeTruthy();
    expect(detalle.body.checkout).toBeTruthy();

    // Registro en otro hotel queda aislado en /api/checkins y /api/checkouts
    const reservaB = await crearReserva(app, adminToken, { hotel_id: hotelB.id });
    await request(app)
      .post(`/api/reservations/${reservaB.id}/check-in`)
      .set(authHeaders(adminToken))
      .send({ time: "2027-09-01T16:00:00.000Z" });

    const checkins = await request(app)
      .get("/api/checkins?from=2027-09-01&to=2027-09-01")
      .set(recep);
    expect(checkins.status).toBe(200);
    expect(checkins.body.map((c: { reservation_id: number }) => c.reservation_id)).toEqual([
      reserva.id,
    ]);

    const checkouts = await request(app)
      .get("/api/checkouts?from=2027-09-03&to=2027-09-03")
      .set(recep);
    expect(checkouts.status).toBe(200);
    expect(checkouts.body.map((c: { reservation_id: number }) => c.reservation_id)).toEqual([
      reserva.id,
    ]);

    const rangoMalo = await request(app)
      .get("/api/checkins?from=2027-09-10&to=2027-09-01")
      .set(recep);
    expect(rangoMalo.status).toBe(400);
  });

  it("congela unit_price al agregar servicios aunque luego cambie el precio en el catálogo", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const admin = authHeaders(adminToken);
    const { accessToken: recepToken } = await crearUsuarioConToken({
      rol: "recepcion",
      hotelId: hotel.id,
    });
    const recep = authHeaders(recepToken);

    const hab = await crearHabitacion(app, adminToken, {
      hotel_id: hotel.id,
      base_price: 100000,
    });
    const cli = await crearCliente(app, adminToken, { hotel_id: hotel.id });
    const serv = await crearServicio(app, adminToken, {
      name: "Desayuno",
      price: 25000,
    });
    const reserva = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-10-01",
      end_date: "2027-10-02",
    });

    const item1 = await request(app)
      .post(`/api/reservations/${reserva.id}/services`)
      .set(recep)
      .send({ service_id: serv.id, quantity: 2 });
    expect(item1.status).toBe(201);
    expect(item1.body.unit_price).toBe(25000);

    // Admin sube el precio del servicio en catálogo a 40000
    const cambioPrecio = await request(app)
      .patch(`/api/services/${serv.id}`)
      .set(admin)
      .send({ price: 40000 });
    expect(cambioPrecio.status).toBe(200);

    // El consumo ya cargado conserva unit_price = 25000
    const listaServicios = await request(app)
      .get(`/api/reservations/${reserva.id}/services`)
      .set(recep);
    expect(listaServicios.status).toBe(200);
    expect(listaServicios.body).toHaveLength(1);
    expect(listaServicios.body[0].unit_price).toBe(25000);

    let det = await request(app).get(`/api/reservations/${reserva.id}`).set(recep);
    expect(det.body.services_amount).toBe(50000);
    expect(det.body.total_amount).toBe(150000);

    // Un consumo nuevo toma el nuevo precio 40000
    const item2 = await request(app)
      .post(`/api/reservations/${reserva.id}/services`)
      .set(recep)
      .send({ service_id: serv.id, quantity: 1 });
    expect(item2.status).toBe(201);
    expect(item2.body.unit_price).toBe(40000);

    det = await request(app).get(`/api/reservations/${reserva.id}`).set(recep);
    expect(det.body.services_amount).toBe(90000);
    expect(det.body.total_amount).toBe(190000);

    // Quitar el segundo consumo reduce el saldo
    const quitar = await request(app)
      .delete(`/api/reservations/${reserva.id}/services/${item2.body.id}`)
      .set(recep);
    expect(quitar.status).toBe(204);

    det = await request(app).get(`/api/reservations/${reserva.id}`).set(recep);
    expect(det.body.services_amount).toBe(50000);
    expect(det.body.balance).toBe(150000);
  });

  it("valida 400, 404 y 409 en servicios de reserva (cantidad, servicio inactivo y estados cerrados)", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const headers = authHeaders(adminToken);

    const hab = await crearHabitacion(app, adminToken, {
      hotel_id: hotel.id,
      base_price: 100000,
    });
    const cli = await crearCliente(app, adminToken, { hotel_id: hotel.id });
    const servActivo = await crearServicio(app, adminToken, { price: 20000 });
    const servInactivo = await crearServicio(app, adminToken, {
      price: 20000,
      status: "INACTIVE",
    });

    const r1 = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-11-01",
      end_date: "2027-11-02",
    });

    const cantInvalida = await request(app)
      .post(`/api/reservations/${r1.id}/services`)
      .set(headers)
      .send({ service_id: servActivo.id, quantity: 0 });
    expect(cantInvalida.status).toBe(400);
    expect(cantInvalida.body.fields).toHaveProperty("quantity");

    const servNoExiste = await request(app)
      .post(`/api/reservations/${r1.id}/services`)
      .set(headers)
      .send({ service_id: 99999, quantity: 1 });
    expect(servNoExiste.status).toBe(404);

    const conServInactivo = await request(app)
      .post(`/api/reservations/${r1.id}/services`)
      .set(headers)
      .send({ service_id: servInactivo.id, quantity: 1 });
    expect(conServInactivo.status).toBe(409);

    const item = await request(app)
      .post(`/api/reservations/${r1.id}/services`)
      .set(headers)
      .send({ service_id: servActivo.id, quantity: 1 });
    expect(item.status).toBe(201);

    // En CHECKED_OUT no deja agregar ni quitar servicios -> 409
    await request(app).post(`/api/reservations/${r1.id}/check-in`).set(headers).send({});
    await request(app)
      .post("/api/payments")
      .set(headers)
      .send({ reservation_id: r1.id, amount: 120000, method: "CASH" });
    await request(app).post(`/api/reservations/${r1.id}/check-out`).set(headers).send({});

    expect(
      (
        await request(app)
          .post(`/api/reservations/${r1.id}/services`)
          .set(headers)
          .send({ service_id: servActivo.id, quantity: 1 })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .delete(`/api/reservations/${r1.id}/services/${item.body.id}`)
          .set(headers)
      ).status,
    ).toBe(409);

    // En CANCELLED tampoco deja agregar servicios -> 409
    const rCancelada = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-11-10",
      end_date: "2027-11-11",
    });
    await request(app).post(`/api/reservations/${rCancelada.id}/cancel`).set(headers);
    expect(
      (
        await request(app)
          .post(`/api/reservations/${rCancelada.id}/services`)
          .set(headers)
          .send({ service_id: servActivo.id, quantity: 1 })
      ).status,
    ).toBe(409);
  });
});
