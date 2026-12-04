import { Application } from "express";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { sequelize } from "../../src/database/db";
import { Client } from "../../src/models/Client";
import { Hotel } from "../../src/models/Hotel";
import { Payment } from "../../src/models/Payment";
import { Reservation } from "../../src/models/Reservation";
import { ReservationService } from "../../src/models/ReservationService";
import { Room } from "../../src/models/Room";
import { RoomType } from "../../src/models/RoomType";
import { Service } from "../../src/models/Service";
import { prepararApp } from "../helpers/app";
import { crearUsuarioConToken } from "../helpers/sesion";

describe("GET /api/dashboard", () => {
  let app: Application;
  let hotel1: Hotel;
  let hotel2: Hotel;
  let tokenAdmin: string;
  let tokenRecepcionHotel1: string;
  let tokenRecepcionHotel2: string;

  const fechaPrueba = "2026-12-04";

  beforeEach(async () => {
    app = await prepararApp();

    hotel1 = await Hotel.create({
      name: "Hotel Los Almendros",
      address: "Calle 1 # 2-3",
      city: "Riohacha",
      country: "Colombia",
      stars: 3,
      status: "ACTIVE",
    });

    hotel2 = await Hotel.create({
      name: "Hotel Brisa",
      address: "Av 5 # 10-20",
      city: "Santa Marta",
      country: "Colombia",
      stars: 4,
      status: "ACTIVE",
    });

    const admin = await crearUsuarioConToken({ rol: "admin", hotelId: hotel1.id });
    const recep1 = await crearUsuarioConToken({ rol: "recepcion", hotelId: hotel1.id });
    const recep2 = await crearUsuarioConToken({ rol: "recepcion", hotelId: hotel2.id });

    tokenAdmin = admin.accessToken;
    tokenRecepcionHotel1 = recep1.accessToken;
    tokenRecepcionHotel2 = recep2.accessToken;

    const sencilla = await RoomType.create({
      name: "Sencilla",
      max_people: 2,
      includes_breakfast: true,
      status: "ACTIVE",
    });
    const doble = await RoomType.create({
      name: "Doble",
      max_people: 3,
      includes_breakfast: false,
      status: "ACTIVE",
    });

    // Hotel 1: 4 habitaciones activas (1 fuera de servicio) + 1 inactiva
    const hab101 = await Room.create({
      number: 101,
      floor: 1,
      capacity: 2,
      base_price: 100000,
      available: true,
      roomtype_id: sencilla.id,
      hotel_id: hotel1.id,
      status: "ACTIVE",
    });
    const hab102 = await Room.create({
      number: 102,
      floor: 1,
      capacity: 2,
      base_price: 100000,
      available: true,
      roomtype_id: sencilla.id,
      hotel_id: hotel1.id,
      status: "ACTIVE",
    });
    const hab304 = await Room.create({
      number: 304,
      floor: 3,
      capacity: 3,
      base_price: 200000,
      available: true,
      roomtype_id: doble.id,
      hotel_id: hotel1.id,
      status: "ACTIVE",
    });
    await Room.create({
      number: 306,
      floor: 3,
      capacity: 3,
      base_price: 200000,
      available: false,
      roomtype_id: doble.id,
      hotel_id: hotel1.id,
      status: "ACTIVE",
    });
    await Room.create({
      number: 999,
      floor: 9,
      capacity: 2,
      base_price: 100000,
      available: true,
      roomtype_id: sencilla.id,
      hotel_id: hotel1.id,
      status: "INACTIVE",
    });

    // Hotel 2: 1 habitación activa con su propia reserva
    const habHotel2 = await Room.create({
      number: 201,
      floor: 2,
      capacity: 2,
      base_price: 150000,
      available: true,
      roomtype_id: sencilla.id,
      hotel_id: hotel2.id,
      status: "ACTIVE",
    });

    const cliente1 = await Client.create({
      first_name: "Ana Lucía",
      last_name: "Barros",
      document: "1001",
      hotel_id: hotel1.id,
      status: "ACTIVE",
    });
    const cliente2 = await Client.create({
      first_name: "Kevin Andrés",
      last_name: "Iguarán",
      document: "1002",
      hotel_id: hotel1.id,
      status: "ACTIVE",
    });
    const clienteHotel2 = await Client.create({
      first_name: "Camille",
      last_name: "Durand",
      document: "2001",
      hotel_id: hotel2.id,
      status: "ACTIVE",
    });

    const desayuno = await Service.create({
      name: "Desayuno",
      price: 25000,
      status: "ACTIVE",
    });

    // 1) Llegada hoy PENDING (101): cuenta en arrivals pero NO ocupa
    await Reservation.create({
      client_id: cliente1.id,
      room_id: hab101.id,
      hotel_id: hotel1.id,
      start_date: "2026-12-04",
      end_date: "2026-12-06",
      number_of_guests: 1,
      room_amount: 200000,
      status: "PENDING",
    });

    // 2) En casa hoy CHECKED_IN (102): cuenta en in_house y ocupa
    const resEnCasa = await Reservation.create({
      client_id: cliente1.id,
      room_id: hab102.id,
      hotel_id: hotel1.id,
      start_date: "2026-12-02",
      end_date: "2026-12-05",
      number_of_guests: 2,
      room_amount: 300000,
      status: "CHECKED_IN",
    });

    // 3) Salida hoy CHECKED_IN con saldo pendiente (304): cuenta en departures y genera alerta
    const resSalidaConSaldo = await Reservation.create({
      client_id: cliente2.id,
      room_id: hab304.id,
      hotel_id: hotel1.id,
      start_date: "2026-12-02",
      end_date: "2026-12-04",
      number_of_guests: 2,
      room_amount: 400000,
      status: "CHECKED_IN",
    });
    await ReservationService.create({
      reservation_id: resSalidaConSaldo.id,
      service_id: desayuno.id,
      quantity: 2,
      unit_price: 25000,
      status: "ACTIVE",
    });
    await Payment.create({
      reservation_id: resSalidaConSaldo.id,
      amount: 264000,
      method: "CARD",
      payment_date: new Date("2026-12-03T12:00:00.000Z"),
      status: "ACTIVE",
    });

    // 4) Llega hoy CONFIRMED en habitación 304 (mismo día que sale el anterior): llega y ocupa
    const resLlegaHoy = await Reservation.create({
      client_id: cliente1.id,
      room_id: hab304.id,
      hotel_id: hotel1.id,
      start_date: "2026-12-04",
      end_date: "2026-12-07",
      number_of_guests: 2,
      room_amount: 600000,
      status: "CONFIRMED",
    });
    await Payment.create({
      reservation_id: resLlegaHoy.id,
      amount: 200000,
      method: "TRANSFER",
      payment_date: new Date("2026-12-01T00:00:00.000Z"),
      status: "ACTIVE",
    });
    // Pago anulado en diciembre: no suma a revenue
    await Payment.create({
      reservation_id: resLlegaHoy.id,
      amount: 500000,
      method: "CASH",
      payment_date: new Date("2026-12-02T10:00:00.000Z"),
      status: "CANCELLED",
    });

    // 4b) Salida hoy CHECKED_OUT ya pagada (101, salió antes de la llegada PENDING de hoy): cuenta en departures y NO genera alerta
    const resSalidaPagada = await Reservation.create({
      client_id: cliente2.id,
      room_id: hab101.id,
      hotel_id: hotel1.id,
      start_date: "2026-12-01",
      end_date: "2026-12-04",
      number_of_guests: 1,
      room_amount: 150000,
      status: "CHECKED_OUT",
    });
    await Payment.create({
      reservation_id: resSalidaPagada.id,
      amount: 150000,
      method: "CARD",
      payment_date: new Date("2026-12-02T14:00:00.000Z"),
      status: "ACTIVE",
    });

    // 5) Reserva pasada pagada en noviembre: aporta a previous_month
    const resNoviembre = await Reservation.create({
      client_id: cliente2.id,
      room_id: hab101.id,
      hotel_id: hotel1.id,
      start_date: "2026-11-10",
      end_date: "2026-11-13",
      number_of_guests: 1,
      room_amount: 300000,
      status: "CHECKED_OUT",
    });
    await Payment.create({
      reservation_id: resNoviembre.id,
      amount: 300000,
      method: "CASH",
      payment_date: new Date("2026-11-12T15:00:00.000Z"),
      status: "ACTIVE",
    });

    // 6) Reserva futura dentro de próximos 7 días (2026-12-10), otra en +8 días (fuera de ventana) y cancelada (ignorada)
    await Reservation.create({
      client_id: cliente1.id,
      room_id: hab101.id,
      hotel_id: hotel1.id,
      start_date: "2026-12-10",
      end_date: "2026-12-12",
      number_of_guests: 1,
      room_amount: 200000,
      status: "CONFIRMED",
    });
    await Reservation.create({
      client_id: cliente1.id,
      room_id: hab101.id,
      hotel_id: hotel1.id,
      start_date: "2026-12-12",
      end_date: "2026-12-14",
      number_of_guests: 1,
      room_amount: 200000,
      status: "CONFIRMED",
    });
    await Reservation.create({
      client_id: cliente2.id,
      room_id: hab102.id,
      hotel_id: hotel1.id,
      start_date: "2026-12-04",
      end_date: "2026-12-06",
      number_of_guests: 1,
      room_amount: 200000,
      status: "CANCELLED",
    });

    // Pagos fuera de la ventana [noviembre, diciembre]: no cuentan
    await Payment.create({
      reservation_id: resNoviembre.id,
      amount: 999999,
      method: "CASH",
      payment_date: new Date("2026-10-31T23:59:59.000Z"),
      status: "ACTIVE",
    });
    await Payment.create({
      reservation_id: resLlegaHoy.id,
      amount: 100000,
      method: "TRANSFER",
      payment_date: new Date("2027-01-01T00:00:00.000Z"),
      status: "ACTIVE",
    });

    // Pago en efectivo en diciembre sobre resEnCasa
    await Payment.create({
      reservation_id: resEnCasa.id,
      amount: 100000,
      method: "CASH",
      payment_date: new Date("2026-12-04T09:00:00.000Z"),
      status: "ACTIVE",
    });

    // Hotel 2: datos aislados
    const resHotel2 = await Reservation.create({
      client_id: clienteHotel2.id,
      room_id: habHotel2.id,
      hotel_id: hotel2.id,
      start_date: "2026-12-04",
      end_date: "2026-12-05",
      number_of_guests: 1,
      room_amount: 150000,
      status: "CONFIRMED",
    });
    await Payment.create({
      reservation_id: resHotel2.id,
      amount: 150000,
      method: "CASH",
      payment_date: new Date("2026-12-04T08:00:00.000Z"),
      status: "ACTIVE",
    });
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it("rechaza con 401 las peticiones sin token", async () => {
    const res = await request(app).get(`/api/dashboard?date=${fechaPrueba}`);
    expect(res.status).toBe(401);
  });

  it("rechaza con 403 a usuarios sin rol permitido", async () => {
    const invitado = await crearUsuarioConToken({ rol: "invitado", hotelId: hotel1.id });
    const res = await request(app)
      .get(`/api/dashboard?date=${fechaPrueba}`)
      .set("Authorization", `Bearer ${invitado.accessToken}`);

    expect(res.status).toBe(403);
  });

  it("rechaza con 400 y fields cuando date es inválida o vacía", async () => {
    for (const fechaInvalida of ["2026-02-30", "no-es-fecha", ""]) {
      const res = await request(app)
        .get(`/api/dashboard?date=${encodeURIComponent(fechaInvalida)}`)
        .set("Authorization", `Bearer ${tokenAdmin}`);

      expect(res.status).toBe(400);
      expect(res.body.fields).toBeDefined();
      expect(res.body.fields.date).toBeTypeOf("string");
    }
  });

  it("permite acceso a admin y recepcion con la forma exacta del contrato", async () => {
    for (const token of [tokenAdmin, tokenRecepcionHotel1]) {
      const res = await request(app)
        .get(`/api/dashboard?date=${fechaPrueba}`)
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(Object.keys(res.body).sort()).toEqual([
        "alerts",
        "arrivals",
        "date",
        "departures",
        "in_house",
        "occupancy_rate",
        "occupied",
        "out_of_service",
        "revenue",
        "rooms_total",
        "upcoming",
      ]);

      expect(res.body.date).toBe("2026-12-04");
      expect(res.body.rooms_total).toBe(4);
      expect(res.body.occupied).toBe(2);
      expect(res.body.out_of_service).toBe(1);
      expect(res.body.occupancy_rate).toBe(0.5);

      expect(res.body.arrivals).toHaveLength(2);
      expect(res.body.departures).toHaveLength(2);
      expect(res.body.in_house).toHaveLength(1);

      const muestra = res.body.arrivals[0];
      expect(Object.keys(muestra).sort()).toEqual([
        "balance",
        "client",
        "end_date",
        "id",
        "nights",
        "number_of_guests",
        "payment_status",
        "room",
        "start_date",
        "status",
        "total_amount",
      ]);
      expect(Object.keys(muestra.room).sort()).toEqual([
        "floor",
        "id",
        "number",
        "roomtype",
      ]);
      expect(Object.keys(muestra.room.roomtype)).toEqual(["name"]);
      expect(Object.keys(muestra.client).sort()).toEqual([
        "first_name",
        "id",
        "last_name",
      ]);

      expect(Object.keys(res.body.revenue).sort()).toEqual([
        "by_method",
        "month",
        "previous_month",
      ]);
      expect(Object.keys(res.body.revenue.by_method).sort()).toEqual([
        "CARD",
        "CASH",
        "TRANSFER",
      ]);
      expect(res.body.revenue).toEqual({
        month: 714000,
        previous_month: 300000,
        by_method: {
          CASH: 100000,
          CARD: 414000,
          TRANSFER: 200000,
        },
      });

      expect(res.body.upcoming).toHaveLength(7);
      expect(res.body.upcoming[0]).toEqual({
        date: "2026-12-05",
        arrivals: 0,
        departures: 1,
      });
      expect(res.body.upcoming[5]).toEqual({
        date: "2026-12-10",
        arrivals: 1,
        departures: 0,
      });
      expect(Object.keys(res.body.upcoming[0]).sort()).toEqual([
        "arrivals",
        "date",
        "departures",
      ]);

      expect(res.body.alerts).toEqual([
        {
          type: "DEPARTURE_WITH_BALANCE",
          reservation_id: expect.any(Number),
          room_number: "304",
          guest: "Kevin Andrés Iguarán",
          balance: 186000,
        },
      ]);
    }
  });

  it("aisla a recepción en su propio hotel aunque pida otro hotel_id, y permite al admin cambiar con hotel_id", async () => {
    const resRecep = await request(app)
      .get(`/api/dashboard?date=${fechaPrueba}&hotel_id=${hotel1.id}`)
      .set("Authorization", `Bearer ${tokenRecepcionHotel2}`);

    expect(resRecep.status).toBe(200);
    expect(resRecep.body.rooms_total).toBe(1);
    expect(resRecep.body.occupied).toBe(1);
    expect(resRecep.body.arrivals).toHaveLength(1);
    expect(resRecep.body.arrivals[0].room.number).toBe(201);
    expect(resRecep.body.alerts).toEqual([]);
    expect(resRecep.body.revenue.month).toBe(150000);

    const resAdminOtroHotel = await request(app)
      .get(`/api/dashboard?date=${fechaPrueba}&hotel_id=${hotel2.id}`)
      .set("Authorization", `Bearer ${tokenAdmin}`);

    expect(resAdminOtroHotel.status).toBe(200);
    expect(resAdminOtroHotel.body.rooms_total).toBe(1);
    expect(resAdminOtroHotel.body.arrivals[0].room.number).toBe(201);
  });

  it("usa la fecha local de hoy cuando se omite el parámetro date", async () => {
    const ahora = new Date();
    const hoyEsperado = `${String(ahora.getFullYear()).padStart(4, "0")}-${String(
      ahora.getMonth() + 1,
    ).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;

    const res = await request(app)
      .get("/api/dashboard")
      .set("Authorization", `Bearer ${tokenAdmin}`);

    expect(res.status).toBe(200);
    expect(res.body.date).toBe(hoyEsperado);
  });
});
