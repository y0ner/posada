import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { sequelize } from "../../src/database/db";
import { crearMigrador } from "../../src/database/migrador";
import { sembrarBase } from "../../src/database/semilla/base";
import {
  FECHA_REFERENCIA_DEMO,
  construirDemo,
  sembrarDemo,
} from "../../src/database/semilla/demo";
import {
  ESTADOS_QUE_OCUPAN,
  calcularMontos,
  cotizar,
  seSolapan,
} from "../../src/domain/reservas";
import { Checkin } from "../../src/models/Checkin";
import { Checkout } from "../../src/models/Checkout";
import { Client } from "../../src/models/Client";
import { Hotel } from "../../src/models/Hotel";
import { Payment } from "../../src/models/Payment";
import { Rate } from "../../src/models/Rate";
import { Reservation } from "../../src/models/Reservation";
import { ReservationService } from "../../src/models/ReservationService";
import { Room } from "../../src/models/Room";
import { RoomType } from "../../src/models/RoomType";
import { Season } from "../../src/models/Season";
import { Service } from "../../src/models/Service";
import { setupAssociations } from "../../src/models/associations";
import { Role } from "../../src/models/authorization/Role";
import { User } from "../../src/models/authorization/User";

describe("semilla y datos de la demo", () => {
  beforeAll(async () => {
    await sequelize.authenticate();
    setupAssociations();
    const migrador = crearMigrador(sequelize, { logger: undefined });
    await migrador.up();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  describe("construirDemo()", () => {
    it("es determinista y genera exactamente los mismos datos en llamadas repetidas", () => {
      const primera = construirDemo();
      const segunda = construirDemo();

      expect(primera).toEqual(segunda);
      expect(primera.version).toBe(1);
      expect(primera.reference_date).toBe(FECHA_REFERENCIA_DEMO);
    });

    it("cumple la estructura de habitaciones, temporadas, tarifas, usuarios sin password y reglas de negocio", () => {
      const demo = construirDemo();
      const {
        hotels,
        room_types,
        rooms,
        seasons,
        rates,
        services,
        clients,
        users,
        reservations,
        reservation_services,
        payments,
        checkins,
        checkouts,
      } = demo.tables;

      expect(hotels).toHaveLength(1);
      expect(hotels[0]).toMatchObject({
        name: "Hotel Los Almendros",
        city: "Riohacha",
        country: "Colombia",
        stars: 3,
      });

      expect(room_types).toHaveLength(4);
      expect(rooms).toHaveLength(24);
      expect(rooms.filter((r) => !r.available).map((r) => r.number)).toEqual([306]);
      expect(seasons).toHaveLength(2);
      expect(rates).toHaveLength(8);
      expect(services).toHaveLength(5);

      expect(users).toHaveLength(2);
      for (const user of users) {
        expect("password" in user).toBe(false);
        expect(user.roles.length).toBeGreaterThan(0);
      }
      expect(JSON.stringify(demo.tables)).not.toMatch(/\$2[aby]\$/);

      // Corte del 2026-12-04
      const ocupadas = reservations.filter(
        (r) =>
          (r.status === "CONFIRMED" || r.status === "CHECKED_IN") &&
          r.start_date <= FECHA_REFERENCIA_DEMO &&
          FECHA_REFERENCIA_DEMO < r.end_date,
      );
      const llegadas = reservations.filter(
        (r) =>
          r.start_date === FECHA_REFERENCIA_DEMO &&
          ["PENDING", "CONFIRMED", "CHECKED_IN"].includes(r.status),
      );
      const salidas = reservations.filter(
        (r) =>
          r.end_date === FECHA_REFERENCIA_DEMO &&
          ["CHECKED_IN", "CHECKED_OUT"].includes(r.status),
      );
      const enCasa = reservations.filter(
        (r) =>
          r.status === "CHECKED_IN" &&
          r.start_date <= FECHA_REFERENCIA_DEMO &&
          FECHA_REFERENCIA_DEMO < r.end_date,
      );

      expect(ocupadas).toHaveLength(18);
      expect(llegadas).toHaveLength(6);
      expect(salidas).toHaveLength(4);
      expect(enCasa).toHaveLength(14);

      // Reserva destacada de Ana Lucía Barros
      const ana = clients.find(
        (c) => c.first_name === "Ana Lucía" && c.last_name === "Barros",
      );
      expect(ana).toBeDefined();
      const hab205 = rooms.find((r) => r.number === 205)!;
      const reservaAna = reservations.find((r) => r.client_id === ana!.id);
      expect(reservaAna).toMatchObject({
        room_id: hab205.id,
        status: "CONFIRMED",
        number_of_guests: 3,
        start_date: "2026-12-12",
        end_date: "2026-12-17",
      });
      const montosAna = calcularMontos(
        reservaAna!.room_amount,
        reservation_services.filter((s) => s.reservation_id === reservaAna!.id),
        payments.filter((p) => p.reservation_id === reservaAna!.id),
      );
      expect(montosAna.balance).toBe(1080000);

      // Salida del día con saldo pendiente: Kevin Andrés Iguarán en la 304
      const kevin = clients.find(
        (c) => c.first_name === "Kevin Andrés" && c.last_name === "Iguarán",
      );
      expect(kevin).toBeDefined();
      const hab304 = rooms.find((r) => r.number === 304)!;
      const reservaKevin = reservations.find((r) => r.client_id === kevin!.id);
      expect(reservaKevin).toMatchObject({
        room_id: hab304.id,
        end_date: FECHA_REFERENCIA_DEMO,
        status: "CHECKED_IN",
      });
      const montosKevin = calcularMontos(
        reservaKevin!.room_amount,
        reservation_services.filter((s) => s.reservation_id === reservaKevin!.id),
        payments.filter((p) => p.reservation_id === reservaKevin!.id),
      );
      expect(montosKevin.balance).toBe(186000);

      // Sin dobles reservas, sin saldos negativos, montos calculados con cotizar()
      const porHabitacion = new Map<number, typeof reservations>();
      const roomMap = new Map(rooms.map((r) => [r.id, r]));
      const checkinPorReserva = new Set(checkins.map((c) => c.reservation_id));
      const checkoutPorReserva = new Set(checkouts.map((c) => c.reservation_id));

      for (const res of reservations) {
        const room = roomMap.get(res.room_id)!;
        const cotizacion = cotizar(
          res.start_date,
          res.end_date,
          { basePrice: room.base_price, roomtypeId: room.roomtype_id },
          seasons,
          rates,
        );
        expect(res.room_amount).toBe(cotizacion.room_amount);

        const srvs = reservation_services.filter((s) => s.reservation_id === res.id);
        const pags = payments.filter((p) => p.reservation_id === res.id);
        const montos = calcularMontos(res.room_amount, srvs, pags);
        expect(montos.balance).toBeGreaterThanOrEqual(0);

        if (res.status === "CHECKED_OUT") {
          expect(montos.balance).toBe(0);
          expect(checkinPorReserva.has(res.id)).toBe(true);
          expect(checkoutPorReserva.has(res.id)).toBe(true);
        }
        if (res.status === "CHECKED_IN") {
          expect(checkinPorReserva.has(res.id)).toBe(true);
          expect(checkoutPorReserva.has(res.id)).toBe(false);
        }
        if (res.status === "CANCELLED") {
          expect(montos.paid_amount).toBe(0);
        }

        if (ESTADOS_QUE_OCUPAN.includes(res.status as (typeof ESTADOS_QUE_OCUPAN)[number])) {
          const previas = porHabitacion.get(res.room_id) ?? [];
          for (const previa of previas) {
            expect(seSolapan(previa, res)).toBe(false);
          }
          previas.push(res);
          porHabitacion.set(res.room_id, previas);
        }
      }

      // Ingresos cercanos a las metas y mezcla de métodos de pago
      const pagosActivos = payments.filter((p) => p.status === "ACTIVE");
      const ingresosNov = pagosActivos
        .filter((p) => p.payment_date.startsWith("2026-11"))
        .reduce((acc, p) => acc + p.amount, 0);
      const ingresosDic = pagosActivos
        .filter((p) => p.payment_date.startsWith("2026-12"))
        .reduce((acc, p) => acc + p.amount, 0);

      expect(ingresosNov).toBeGreaterThan(59000000);
      expect(ingresosNov).toBeLessThan(63000000);
      expect(ingresosDic).toBeGreaterThan(17500000);
      expect(ingresosDic).toBeLessThan(19500000);

      const metodosPresentes = new Set(pagosActivos.map((p) => p.method));
      expect(metodosPresentes).toEqual(new Set(["CASH", "CARD", "TRANSFER"]));
    });
  });

  describe("sembrarBase() y sembrarDemo()", () => {
    it("falla con mensajes claros si faltan ADMIN_EMAIL o ADMIN_PASSWORD o si la clave es corta", async () => {
      vi.stubEnv("ADMIN_EMAIL", "");
      vi.stubEnv("ADMIN_PASSWORD", "ClaveSegura123");
      await expect(sembrarBase()).rejects.toThrow(/ADMIN_EMAIL/);

      vi.stubEnv("ADMIN_EMAIL", "no-es-correo");
      await expect(sembrarBase()).rejects.toThrow(/ADMIN_EMAIL/);

      vi.stubEnv("ADMIN_EMAIL", "admin@hotel.test");
      vi.stubEnv("ADMIN_PASSWORD", "");
      await expect(sembrarBase()).rejects.toThrow(/ADMIN_PASSWORD/);

      vi.stubEnv("ADMIN_PASSWORD", "1234567");
      await expect(sembrarBase()).rejects.toThrow(/8 caracteres/);
    });

    it("inserta semilla base + demo sobre una base migrada y es idempotente", async () => {
      vi.stubEnv("ADMIN_EMAIL", "jefe@posada.test");
      vi.stubEnv("ADMIN_PASSWORD", "ClaveAdmin123");
      vi.stubEnv("HOTEL_NAME", "");

      const base = await sembrarBase();
      expect(base.hotel.name).toBe("Mi hotel");
      expect(base.admin.email).toBe("jefe@posada.test");
      expect(base.userCreated).toBe(true);

      const demo = await sembrarDemo();

      const roles = await Role.findAll({ order: [["name", "ASC"]] });
      expect(roles.map((r) => r.name)).toEqual(["admin", "recepcion"]);

      const hotelDemo = await Hotel.findOne({ where: { name: "Hotel Los Almendros" } });
      expect(hotelDemo).not.toBeNull();
      expect(await Room.count({ where: { hotel_id: hotelDemo!.id } })).toBe(24);
      expect(await RoomType.count()).toBe(demo.tables.room_types.length);
      expect(await Season.count({ where: { hotel_id: hotelDemo!.id } })).toBe(2);
      expect(await Rate.count()).toBe(demo.tables.rates.length);
      expect(await Service.count()).toBe(demo.tables.services.length);
      expect(await Client.count({ where: { hotel_id: hotelDemo!.id } })).toBe(
        demo.tables.clients.length,
      );
      expect(await Reservation.count({ where: { hotel_id: hotelDemo!.id } })).toBe(
        demo.tables.reservations.length,
      );
      expect(await ReservationService.count()).toBe(
        demo.tables.reservation_services.length,
      );
      expect(await Payment.count()).toBe(demo.tables.payments.length);
      expect(await Checkin.count()).toBe(demo.tables.checkins.length);
      expect(await Checkout.count()).toBe(demo.tables.checkouts.length);

      // Verifica contraseñas con hash bcrypt válido para usuarios base y demo
      const adminBaseDb = await User.scope("conPassword").findOne({
        where: { email: "jefe@posada.test" },
      });
      expect(await adminBaseDb!.checkPassword("ClaveAdmin123")).toBe(true);

      const adminDemoDb = await User.scope("conPassword").findOne({
        where: { email: "admin@posada.demo" },
        include: [{ model: Role }],
      });
      expect(adminDemoDb).not.toBeNull();
      expect(adminDemoDb!.hotel_id).toBe(hotelDemo!.id);
      expect(await adminDemoDb!.checkPassword("demo-admin")).toBe(true);
      expect(adminDemoDb!.Roles?.map((r) => r.name)).toEqual(["admin"]);

      const recepDemoDb = await User.scope("conPassword").findOne({
        where: { email: "recepcion@posada.demo" },
        include: [{ model: Role }],
      });
      expect(recepDemoDb).not.toBeNull();
      expect(recepDemoDb!.hotel_id).toBe(hotelDemo!.id);
      expect(await recepDemoDb!.checkPassword("demo-recepcion")).toBe(true);
      expect(recepDemoDb!.Roles?.map((r) => r.name)).toEqual(["recepcion"]);

      // Ejecución repetida no falla ni duplica registros
      const baseRepetida = await sembrarBase();
      expect(baseRepetida.userCreated).toBe(false);
      await sembrarDemo();

      expect(await Hotel.count()).toBe(2);
      expect(await Room.count()).toBe(24);
      expect(await Reservation.count()).toBe(demo.tables.reservations.length);
      expect(await Payment.count()).toBe(demo.tables.payments.length);
    });
  });
});
