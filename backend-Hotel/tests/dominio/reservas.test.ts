import { describe, expect, it } from "vitest";
import {
  ESTADOS_RESERVA,
  TarifaPlano,
  TemporadaPlano,
  calcularMontos,
  cotizar,
  esFechaValidaYmd,
  nochesEntre,
  precioDeNoche,
  puedeTransicionar,
  redondear,
  seSolapan,
} from "../../src/domain/reservas";

describe("dominio de reservas", () => {
  describe("nochesEntre y validación de fechas UTC", () => {
    it("calcula las noches dentro de un mismo mes sin incluir la fecha de salida", () => {
      expect(nochesEntre("2026-05-10", "2026-05-13")).toEqual([
        "2026-05-10",
        "2026-05-11",
        "2026-05-12",
      ]);
    });

    it("cruza correctamente fin de mes y años bisiestos", () => {
      expect(nochesEntre("2026-01-30", "2026-02-02")).toEqual([
        "2026-01-30",
        "2026-01-31",
        "2026-02-01",
      ]);

      expect(nochesEntre("2024-02-28", "2024-03-02")).toEqual([
        "2024-02-28",
        "2024-02-29",
        "2024-03-01",
      ]);

      expect(nochesEntre("2026-02-27", "2026-03-02")).toEqual([
        "2026-02-27",
        "2026-02-28",
        "2026-03-01",
      ]);
    });

    it("cruza correctamente fin de año", () => {
      expect(nochesEntre("2026-12-30", "2027-01-03")).toEqual([
        "2026-12-30",
        "2026-12-31",
        "2027-01-01",
        "2027-01-02",
      ]);
    });

    it("devuelve arreglo vacío cuando inicio es igual o posterior al fin", () => {
      expect(nochesEntre("2026-06-10", "2026-06-10")).toEqual([]);
      expect(nochesEntre("2026-06-12", "2026-06-10")).toEqual([]);
    });

    it("rechaza fechas inexistentes en calendario", () => {
      expect(esFechaValidaYmd("2026-02-30")).toBe(false);
      expect(esFechaValidaYmd("2026-02-29")).toBe(false);
      expect(esFechaValidaYmd("2024-02-29")).toBe(true);
      expect(() => nochesEntre("2026-02-30", "2026-03-02")).toThrow();
    });
  });

  describe("precioDeNoche y cotizar", () => {
    const habitacion = { basePrice: 100, roomtypeId: 2 };
    const temporadas: TemporadaPlano[] = [
      {
        id: 1,
        start_date: "2026-07-01",
        end_date: "2026-07-10",
        price_multiplier: 1.5,
        status: "ACTIVE",
      },
      {
        id: 2,
        start_date: "2026-07-08",
        end_date: "2026-07-20",
        price_multiplier: 1.25,
        status: "ACTIVE",
      },
      {
        id: 3,
        start_date: "2026-08-01",
        end_date: "2026-08-10",
        price_multiplier: 2,
        status: "INACTIVE",
      },
    ];
    const tarifas: TarifaPlano[] = [
      {
        id: 10,
        season_id: 1,
        roomtype_id: 2,
        amount: 180,
        status: "ACTIVE",
      },
      {
        id: 11,
        season_id: 2,
        roomtype_id: 99,
        amount: 300,
        status: "ACTIVE",
      },
      {
        id: 12,
        season_id: 2,
        roomtype_id: 2,
        amount: 999,
        status: "INACTIVE",
      },
    ];

    it("usa la tarifa activa cuando existe para temporada y tipo de habitación", () => {
      expect(precioDeNoche("2026-07-05", habitacion, temporadas, tarifas)).toEqual({
        date: "2026-07-05",
        amount: 180,
        season_id: 1,
        rate_id: 10,
      });
    });

    it("usa base_price por price_multiplier cuando hay temporada pero no tarifa activa para el tipo", () => {
      // En 2026-07-12 aplica temporada 2 (tarifa 12 es INACTIVE y tarifa 11 es de otro tipo)
      expect(precioDeNoche("2026-07-12", habitacion, temporadas, tarifas)).toEqual({
        date: "2026-07-12",
        amount: 125,
        season_id: 2,
        rate_id: null,
      });
    });

    it("usa base_price cuando no hay temporada activa", () => {
      // 2026-08-05 corresponde a temporada INACTIVE
      expect(precioDeNoche("2026-08-05", habitacion, temporadas, tarifas)).toEqual({
        date: "2026-08-05",
        amount: 100,
        season_id: null,
        rate_id: null,
      });
    });

    it("elige la temporada de inicio más reciente cuando dos temporadas cubren la misma noche", () => {
      // 2026-07-09 está en temporada 1 (inicio 2026-07-01) y temporada 2 (inicio 2026-07-08)
      expect(precioDeNoche("2026-07-09", habitacion, temporadas, tarifas)).toEqual({
        date: "2026-07-09",
        amount: 125,
        season_id: 2,
        rate_id: null,
      });
    });

    it("cotiza una estancia que cruza dos temporadas y noches sin temporada", () => {
      // 2026-06-30: base (100)
      // 2026-07-01: temp 1 + tarifa 10 (180)
      // 2026-07-08: temp 2 (inicio más reciente) + multiplicador (125)
      const resultado = cotizar(
        "2026-06-30",
        "2026-07-03",
        habitacion,
        temporadas,
        tarifas,
      );

      expect(resultado).toEqual({
        nights: 3,
        breakdown: [
          { date: "2026-06-30", amount: 100, season_id: null, rate_id: null },
          { date: "2026-07-01", amount: 180, season_id: 1, rate_id: 10 },
          { date: "2026-07-02", amount: 180, season_id: 1, rate_id: 10 },
        ],
        room_amount: 460,
      });

      const cruzandoDosTemporadas = cotizar(
        "2026-07-07",
        "2026-07-10",
        habitacion,
        temporadas,
        tarifas,
      );

      expect(cruzandoDosTemporadas).toEqual({
        nights: 3,
        breakdown: [
          { date: "2026-07-07", amount: 180, season_id: 1, rate_id: 10 },
          { date: "2026-07-08", amount: 125, season_id: 2, rate_id: null },
          { date: "2026-07-09", amount: 125, season_id: 2, rate_id: null },
        ],
        room_amount: 430,
      });
    });

    it("redondea a 2 decimales correctamente", () => {
      expect(redondear(1.005)).toBe(1.01);
      const resultado = cotizar(
        "2026-07-10",
        "2026-07-13",
        { basePrice: 33.33, roomtypeId: 1 },
        [{ id: 9, start_date: "2026-07-01", end_date: "2026-07-31", price_multiplier: 1.15 }],
        [],
      );
      expect(resultado.breakdown.map((n) => n.amount)).toEqual([38.33, 38.33, 38.33]);
      expect(resultado.room_amount).toBe(114.99);
    });
  });

  describe("seSolapan", () => {
    it("no choca cuando la salida de una reserva coincide con la llegada de otra", () => {
      expect(
        seSolapan(
          { start_date: "2026-05-01", end_date: "2026-05-05" },
          { start_date: "2026-05-05", end_date: "2026-05-08" },
        ),
      ).toBe(false);
      expect(
        seSolapan(
          { start_date: "2026-05-05", end_date: "2026-05-08" },
          { start_date: "2026-05-01", end_date: "2026-05-05" },
        ),
      ).toBe(false);
    });

    it("choca cuando comparten al menos una noche", () => {
      expect(
        seSolapan(
          { start_date: "2026-05-01", end_date: "2026-05-06" },
          { start_date: "2026-05-05", end_date: "2026-05-08" },
        ),
      ).toBe(true);
      expect(
        seSolapan(
          { start_date: "2026-05-02", end_date: "2026-05-04" },
          { start_date: "2026-05-01", end_date: "2026-05-10" },
        ),
      ).toBe(true);
      expect(
        seSolapan(
          { start_date: "2026-05-01", end_date: "2026-05-05" },
          { start_date: "2026-05-01", end_date: "2026-05-05" },
        ),
      ).toBe(true);
    });
  });

  describe("calcularMontos", () => {
    const items = [
      { quantity: 2, unit_price: 25.5, status: "ACTIVE" },
      { quantity: 1, unit_price: 100, status: "INACTIVE" },
    ];

    it("calcula UNPAID sin pagos activos", () => {
      expect(calcularMontos(200, items, [])).toEqual({
        services_amount: 51,
        total_amount: 251,
        paid_amount: 0,
        balance: 251,
        payment_status: "UNPAID",
      });
    });

    it("calcula PARTIAL con abono parcial", () => {
      expect(
        calcularMontos(200, items, [{ amount: 100, status: "ACTIVE" }]),
      ).toEqual({
        services_amount: 51,
        total_amount: 251,
        paid_amount: 100,
        balance: 151,
        payment_status: "PARTIAL",
      });
    });

    it("calcula PAID cuando los pagos activos cubren el total", () => {
      expect(
        calcularMontos(200, items, [
          { amount: 100, status: "ACTIVE" },
          { amount: 151, status: "ACTIVE" },
        ]),
      ).toEqual({
        services_amount: 51,
        total_amount: 251,
        paid_amount: 251,
        balance: 0,
        payment_status: "PAID",
      });
    });

    it("ignora pagos anulados y recalcula el saldo pendiente", () => {
      expect(
        calcularMontos(200, items, [
          { amount: 100, status: "ACTIVE" },
          { amount: 151, status: "CANCELLED" },
        ]),
      ).toEqual({
        services_amount: 51,
        total_amount: 251,
        paid_amount: 100,
        balance: 151,
        payment_status: "PARTIAL",
      });

      expect(
        calcularMontos(200, items, [{ amount: 251, status: "CANCELLED" }]),
      ).toEqual({
        services_amount: 51,
        total_amount: 251,
        paid_amount: 0,
        balance: 251,
        payment_status: "UNPAID",
      });
    });
  });

  describe("puedeTransicionar", () => {
    it("permite las transiciones válidas del flujo", () => {
      expect(puedeTransicionar("PENDING", "CONFIRMED")).toBe(true);
      expect(puedeTransicionar("PENDING", "CHECKED_IN")).toBe(true);
      expect(puedeTransicionar("PENDING", "CANCELLED")).toBe(true);
      expect(puedeTransicionar("CONFIRMED", "CHECKED_IN")).toBe(true);
      expect(puedeTransicionar("CONFIRMED", "CANCELLED")).toBe(true);
      expect(puedeTransicionar("CHECKED_IN", "CHECKED_OUT")).toBe(true);
    });

    it("rechaza transiciones inválidas y estados terminales", () => {
      expect(puedeTransicionar("PENDING", "CHECKED_OUT")).toBe(false);
      expect(puedeTransicionar("CONFIRMED", "CHECKED_OUT")).toBe(false);
      expect(puedeTransicionar("CHECKED_IN", "CANCELLED")).toBe(false);
      expect(puedeTransicionar("CHECKED_IN", "CONFIRMED")).toBe(false);
      expect(puedeTransicionar("CHECKED_IN", "CHECKED_IN")).toBe(false);

      for (const destino of ESTADOS_RESERVA) {
        expect(puedeTransicionar("CHECKED_OUT", destino)).toBe(false);
        expect(puedeTransicionar("CANCELLED", destino)).toBe(false);
      }
    });
  });
});
