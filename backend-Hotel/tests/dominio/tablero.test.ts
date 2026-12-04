import { describe, expect, it } from "vitest";
import {
  PagoTablero,
  ReservaOcupacion,
  ReservaSalidaAlerta,
  ReservaTableroBase,
  alertas,
  calcularTasaOcupacion,
  clasificarDia,
  habitacionesOcupadas,
  ingresosPorMes,
  proximosDias,
  sumarDiasYmd,
} from "../../src/domain/tablero";

describe("dominio de tablero", () => {
  describe("clasificarDia en fronteras de fechas y estados", () => {
    const fecha = "2026-12-04";

    const reservas: ReservaTableroBase[] = [
      // Llega hoy (PENDING)
      { id: 1, start_date: "2026-12-04", end_date: "2026-12-06", status: "PENDING" },
      // Llega hoy (CONFIRMED)
      { id: 2, start_date: "2026-12-04", end_date: "2026-12-07", status: "CONFIRMED" },
      // Llegó hoy y ya hizo check-in (es llegada y también está en casa)
      { id: 3, start_date: "2026-12-04", end_date: "2026-12-06", status: "CHECKED_IN" },
      // En casa desde antes, sigue después de hoy
      { id: 4, start_date: "2026-12-02", end_date: "2026-12-06", status: "CHECKED_IN" },
      // Sale hoy, aún sin check-out (es salida, ya no está en casa)
      { id: 5, start_date: "2026-12-01", end_date: "2026-12-04", status: "CHECKED_IN" },
      // Sale hoy y ya hizo check-out
      { id: 6, start_date: "2026-12-02", end_date: "2026-12-04", status: "CHECKED_OUT" },
      // CONFIRMED con salida hoy pero nunca hizo check-in: no es salida
      { id: 7, start_date: "2026-12-02", end_date: "2026-12-04", status: "CONFIRMED" },
      // CANCELLED que coincide en llegada, salida o rango: nunca cuenta
      { id: 8, start_date: "2026-12-04", end_date: "2026-12-06", status: "CANCELLED" },
      { id: 9, start_date: "2026-12-01", end_date: "2026-12-04", status: "CANCELLED" },
      { id: 10, start_date: "2026-12-02", end_date: "2026-12-06", status: "CANCELLED" },
      // Salió ayer y llega mañana: fuera de hoy
      { id: 11, start_date: "2026-12-01", end_date: "2026-12-03", status: "CHECKED_OUT" },
      { id: 12, start_date: "2026-12-05", end_date: "2026-12-07", status: "CONFIRMED" },
    ];

    it("clasifica llegadas, salidas y en casa excluyendo CANCELLED", () => {
      const resultado = clasificarDia(fecha, reservas);

      expect(resultado.arrivals.map((r) => r.id)).toEqual([1, 2, 3]);
      expect(resultado.departures.map((r) => r.id)).toEqual([5, 6]);
      expect(resultado.in_house.map((r) => r.id)).toEqual([3, 4]);
    });
  });

  describe("habitacionesOcupadas y tasa de ocupación", () => {
    const fecha = "2026-12-04";

    it("no cuenta PENDING ni CANCELLED ni salidas del día; sí cuenta CONFIRMED y CHECKED_IN", () => {
      const reservas: ReservaOcupacion[] = [
        // PENDING llega hoy: es llegada pero NO ocupa
        { id: 1, room_id: 101, start_date: "2026-12-04", end_date: "2026-12-06", status: "PENDING" },
        // CONFIRMED llega hoy: sí ocupa
        { id: 2, room_id: 102, start_date: "2026-12-04", end_date: "2026-12-06", status: "CONFIRMED" },
        // CHECKED_IN en casa: sí ocupa
        { id: 3, room_id: 103, start_date: "2026-12-02", end_date: "2026-12-06", status: "CHECKED_IN" },
        // CHECKED_IN sale hoy (end_date === fecha): NO ocupa la noche de hoy
        { id: 4, room_id: 104, start_date: "2026-12-01", end_date: "2026-12-04", status: "CHECKED_IN" },
        // CANCELLED en rango: NO ocupa
        { id: 5, room_id: 105, start_date: "2026-12-03", end_date: "2026-12-06", status: "CANCELLED" },
        // Reserva misma habitación 102: no debe contar doble
        { id: 6, room_id: 102, start_date: "2026-12-04", end_date: "2026-12-05", status: "CONFIRMED" },
      ];

      expect(habitacionesOcupadas(fecha, reservas)).toBe(2);
    });

    it("calcula la tasa de ocupación sin dividir por cero", () => {
      expect(calcularTasaOcupacion(0, 0)).toBe(0);
      expect(calcularTasaOcupacion(18, 24)).toBe(0.75);
      expect(calcularTasaOcupacion(1, 3)).toBe(0.3333);
    });
  });

  describe("ingresosPorMes", () => {
    it("suma solo pagos ACTIVE del mes de la fecha y del mes anterior", () => {
      const pagos: PagoTablero[] = [
        { amount: 100000, method: "CASH", payment_date: "2026-12-01T10:00:00.000Z", status: "ACTIVE" },
        { amount: 250000.5, method: "CARD", payment_date: new Date("2026-12-04T15:30:00.000Z"), status: "ACTIVE" },
        { amount: 50000, method: "TRANSFER", payment_date: "2026-12-10", status: "ACTIVE" },
        // Pago anulado en el mes actual: no cuenta
        { amount: 999999, method: "CASH", payment_date: "2026-12-02", status: "CANCELLED" },
        // Mes anterior (noviembre)
        { amount: 400000, method: "TRANSFER", payment_date: "2026-11-15", status: "ACTIVE" },
        { amount: 120000, method: "CASH", payment_date: "2026-11-30T23:59:59.000Z", status: "ACTIVE" },
        { amount: 80000, method: "CARD", payment_date: "2026-11-20", status: "CANCELLED" },
        // Meses fuera de ventana (octubre y enero): no cuentan
        { amount: 300000, method: "CASH", payment_date: "2026-10-31", status: "ACTIVE" },
        { amount: 300000, method: "CASH", payment_date: "2027-01-01", status: "ACTIVE" },
      ];

      expect(ingresosPorMes(pagos, "2026-12-04")).toEqual({
        month: 400000.5,
        previous_month: 520000,
        by_method: {
          CASH: 100000,
          CARD: 250000.5,
          TRANSFER: 50000,
        },
      });
    });

    it("cruza cambio de año correctamente cuando la fecha está en enero", () => {
      const pagos: PagoTablero[] = [
        { amount: 150000, method: "CASH", payment_date: "2026-01-05", status: "ACTIVE" },
        { amount: 600000, method: "CARD", payment_date: "2025-12-28", status: "ACTIVE" },
      ];

      expect(ingresosPorMes(pagos, "2026-01-10")).toEqual({
        month: 150000,
        previous_month: 600000,
        by_method: {
          CASH: 150000,
          CARD: 0,
          TRANSFER: 0,
        },
      });
    });
  });

  describe("proximosDias", () => {
    it("genera los 7 días siguientes cruzando año con conteos por día", () => {
      const reservas: ReservaTableroBase[] = [
        { id: 1, start_date: "2026-12-30", end_date: "2027-01-01", status: "CHECKED_IN" },
        { id: 2, start_date: "2026-12-31", end_date: "2027-01-03", status: "CONFIRMED" },
        { id: 3, start_date: "2027-01-01", end_date: "2027-01-02", status: "PENDING" },
        { id: 4, start_date: "2026-12-31", end_date: "2027-01-02", status: "CANCELLED" },
      ];

      expect(sumarDiasYmd("2026-12-30", 1)).toBe("2026-12-31");
      expect(() => sumarDiasYmd("2026-02-30", 1)).toThrow();
      expect(proximosDias("2026-12-30", reservas, 7)).toEqual([
        { date: "2026-12-31", arrivals: 1, departures: 0 },
        { date: "2027-01-01", arrivals: 1, departures: 1 },
        { date: "2027-01-02", arrivals: 0, departures: 1 },
        { date: "2027-01-03", arrivals: 0, departures: 1 },
        { date: "2027-01-04", arrivals: 0, departures: 0 },
        { date: "2027-01-05", arrivals: 0, departures: 0 },
        { date: "2027-01-06", arrivals: 0, departures: 0 },
      ]);
    });

    it("cuenta reserva CONFIRMED del día+2 al día+4 como llegada y salida y excluye CANCELLED y CHECKED_OUT", () => {
      const reservas: ReservaTableroBase[] = [
        { id: 1, start_date: "2026-12-06", end_date: "2026-12-08", status: "CONFIRMED" },
        { id: 2, start_date: "2026-12-06", end_date: "2026-12-08", status: "CANCELLED" },
        { id: 3, start_date: "2026-12-05", end_date: "2026-12-07", status: "CHECKED_OUT" },
      ];

      expect(proximosDias("2026-12-04", reservas, 7)).toEqual([
        { date: "2026-12-05", arrivals: 0, departures: 0 },
        { date: "2026-12-06", arrivals: 1, departures: 0 },
        { date: "2026-12-07", arrivals: 0, departures: 0 },
        { date: "2026-12-08", arrivals: 0, departures: 1 },
        { date: "2026-12-09", arrivals: 0, departures: 0 },
        { date: "2026-12-10", arrivals: 0, departures: 0 },
        { date: "2026-12-11", arrivals: 0, departures: 0 },
      ]);
    });
  });

  describe("alertas", () => {
    it("emite alerta solo para salidas del día con saldo mayor a 0", () => {
      const salidas: ReservaSalidaAlerta[] = [
        {
          id: 10,
          room: { number: 304 },
          client: { first_name: "Kevin Andrés", last_name: "Iguarán" },
          balance: 186000,
          end_date: "2026-12-04",
          status: "CHECKED_IN",
        },
        {
          id: 11,
          room: { number: 101 },
          client: { first_name: "Ana", last_name: "Pérez" },
          balance: 0,
          end_date: "2026-12-04",
          status: "CHECKED_OUT",
        },
        {
          id: 12,
          room: { number: 102 },
          client: { first_name: "Luis", last_name: "Gómez" },
          balance: 50000,
          end_date: "2026-12-05",
          status: "CHECKED_IN",
        },
      ];

      expect(alertas("2026-12-04", salidas)).toEqual([
        {
          type: "DEPARTURE_WITH_BALANCE",
          reservation_id: 10,
          room_number: "304",
          guest: "Kevin Andrés Iguarán",
          balance: 186000,
        },
      ]);
    });
  });
});
