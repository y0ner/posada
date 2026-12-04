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
} from "../helpers/datos";
import { crearUsuarioConToken } from "../helpers/sesion";

describe("HTTP /api/payments", () => {
  let app: Application;

  beforeEach(async () => {
    app = await prepararApp();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it("registra pago parcial → PARTIAL, pago restante → PAID y anulación void sube el saldo", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const { accessToken: recepToken } = await crearUsuarioConToken({
      rol: "recepcion",
      hotelId: hotel.id,
    });
    const recep = authHeaders(recepToken);

    const hab = await crearHabitacion(app, adminToken, {
      hotel_id: hotel.id,
      base_price: 250000,
    });
    const cli = await crearCliente(app, adminToken, { hotel_id: hotel.id });
    const reserva = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-05-10",
      end_date: "2027-05-12",
    });
    expect(reserva.total_amount).toBe(500000);
    expect(reserva.payment_status).toBe("UNPAID");

    const p1 = await request(app)
      .post("/api/payments")
      .set(recep)
      .send({
        reservation_id: reserva.id,
        amount: 200000,
        method: "TRANSFER",
        reference: "TRF-001",
      });
    expect(p1.status).toBe(201);
    expect(p1.body.amount).toBe(200000);
    expect(p1.body.status).toBe("ACTIVE");

    let det = await request(app).get(`/api/reservations/${reserva.id}`).set(recep);
    expect(det.body.paid_amount).toBe(200000);
    expect(det.body.balance).toBe(300000);
    expect(det.body.payment_status).toBe("PARTIAL");

    const p2 = await request(app)
      .post("/api/payments")
      .set(recep)
      .send({
        reservation_id: reserva.id,
        amount: 300000,
        method: "CARD",
      });
    expect(p2.status).toBe(201);

    det = await request(app).get(`/api/reservations/${reserva.id}`).set(recep);
    expect(det.body.paid_amount).toBe(500000);
    expect(det.body.balance).toBe(0);
    expect(det.body.payment_status).toBe("PAID");

    const anulado = await request(app)
      .post(`/api/payments/${p2.body.id}/void`)
      .set(recep);
    expect(anulado.status).toBe(200);
    expect(anulado.body.status).toBe("CANCELLED");

    det = await request(app).get(`/api/reservations/${reserva.id}`).set(recep);
    expect(det.body.paid_amount).toBe(200000);
    expect(det.body.balance).toBe(300000);
    expect(det.body.payment_status).toBe("PARTIAL");

    const reanular = await request(app)
      .post(`/api/payments/${p2.body.id}/void`)
      .set(recep);
    expect(reanular.status).toBe(409);
  });

  it("rechaza pago mayor que el saldo 409, pago en reserva cancelada 409 y datos inválidos 400", async () => {
    const { hotel, accessToken: adminToken } = await crearAdminInicial();
    const headers = authHeaders(adminToken);

    const hab = await crearHabitacion(app, adminToken, {
      hotel_id: hotel.id,
      base_price: 150000,
    });
    const cli = await crearCliente(app, adminToken, { hotel_id: hotel.id });
    const reserva = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-06-01",
      end_date: "2027-06-03",
    });

    const excesoTotal = await request(app)
      .post("/api/payments")
      .set(headers)
      .send({ reservation_id: reserva.id, amount: 300001, method: "CASH" });
    expect(excesoTotal.status).toBe(409);

    const abono = await request(app)
      .post("/api/payments")
      .set(headers)
      .send({ reservation_id: reserva.id, amount: 100000, method: "CASH" });
    expect(abono.status).toBe(201);

    const excesoSaldo = await request(app)
      .post("/api/payments")
      .set(headers)
      .send({ reservation_id: reserva.id, amount: 250000, method: "CASH" });
    expect(excesoSaldo.status).toBe(409);

    const invalido = await request(app)
      .post("/api/payments")
      .set(headers)
      .send({ reservation_id: reserva.id, amount: 0, method: "BITCOIN" });
    expect(invalido.status).toBe(400);
    expect(invalido.body.fields).toMatchObject({
      amount: expect.any(String),
      method: expect.any(String),
    });

    const montoRedondeadoCero = await request(app)
      .post("/api/payments")
      .set(headers)
      .send({ reservation_id: reserva.id, amount: 0.001, method: "CASH" });
    expect(montoRedondeadoCero.status).toBe(400);

    const cancelada = await crearReserva(app, adminToken, {
      client_id: cli.id,
      room_id: hab.id,
      start_date: "2027-06-10",
      end_date: "2027-06-12",
    });
    await request(app).post(`/api/reservations/${cancelada.id}/cancel`).set(headers);

    const pagoEnCancelada = await request(app)
      .post("/api/payments")
      .set(headers)
      .send({ reservation_id: cancelada.id, amount: 50000, method: "CASH" });
    expect(pagoEnCancelada.status).toBe(409);
  });

  it("filtra pagos por reserva y fechas y aísla entre hoteles con 404", async () => {
    const { hotel: hotelA, accessToken: adminToken } = await crearAdminInicial();
    const hotelB = await crearHotel(app, adminToken, { name: "Hotel B" });

    const { accessToken: recepAToken } = await crearUsuarioConToken({
      rol: "recepcion",
      hotelId: hotelA.id,
    });
    const recepA = authHeaders(recepAToken);
    const admin = authHeaders(adminToken);

    const resA = await crearReserva(app, adminToken, { hotel_id: hotelA.id });
    const resB = await crearReserva(app, adminToken, { hotel_id: hotelB.id });

    const pagoA = await request(app)
      .post("/api/payments")
      .set(admin)
      .send({
        reservation_id: resA.id,
        amount: 100000,
        method: "CASH",
        payment_date: "2027-05-02T12:00:00.000Z",
      });
    const pagoB = await request(app)
      .post("/api/payments")
      .set(admin)
      .send({
        reservation_id: resB.id,
        amount: 100000,
        method: "CASH",
        payment_date: "2027-05-02T12:00:00.000Z",
      });

    const listaA = await request(app)
      .get(`/api/payments?reservation_id=${resA.id}&from=2027-05-01&to=2027-05-03`)
      .set(recepA);
    expect(listaA.status).toBe(200);
    expect(listaA.body.map((p: { id: number }) => p.id)).toEqual([pagoA.body.id]);

    const filtroInvalido = await request(app)
      .get("/api/payments?from=2027-05-10&to=2027-05-01")
      .set(recepA);
    expect(filtroInvalido.status).toBe(400);

    expect((await request(app).get(`/api/payments/${pagoB.body.id}`).set(recepA)).status).toBe(404);
    expect((await request(app).post(`/api/payments/${pagoB.body.id}/void`).set(recepA)).status).toBe(
      404,
    );
    expect(
      (
        await request(app)
          .post("/api/payments")
          .set(recepA)
          .send({ reservation_id: resB.id, amount: 10000, method: "CASH" })
      ).status,
    ).toBe(404);
  });
});
