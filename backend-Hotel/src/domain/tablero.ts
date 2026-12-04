import {
  ESTADOS_QUE_OCUPAN,
  PaymentMethod,
  PaymentStatus,
  ReservationStatus,
  aFechaYmd,
  esFechaValidaYmd,
  redondear,
} from "./reservas";

const UN_DIA_MS = 24 * 60 * 60 * 1000;
const PATRON_FECHA_YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

const ESTADOS_LLEGADA: ReadonlySet<ReservationStatus> = new Set([
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
]);

const ESTADOS_SALIDA: ReadonlySet<ReservationStatus> = new Set([
  "CHECKED_IN",
  "CHECKED_OUT",
]);

const ESTADOS_PROXIMOS: ReadonlySet<ReservationStatus> = new Set(ESTADOS_QUE_OCUPAN);

export interface ReservaTableroBase {
  id: number;
  start_date: string;
  end_date: string;
  status: ReservationStatus;
}

export type ReservaOcupacion = ReservaTableroBase &
  (
    | { room_id: number; room?: { id: number } }
    | { room_id?: number; room: { id: number } }
  );

export interface ReservaResumida {
  id: number;
  room: {
    id: number;
    number: number;
    floor: number;
    roomtype: {
      name: string;
    };
  };
  client: {
    id: number;
    first_name: string;
    last_name: string;
  };
  start_date: string;
  end_date: string;
  nights: number;
  number_of_guests: number;
  status: ReservationStatus;
  total_amount: number;
  balance: number;
  payment_status: PaymentStatus;
}

export interface ClasificacionDia<T extends ReservaTableroBase> {
  arrivals: T[];
  departures: T[];
  in_house: T[];
}

export interface PagoTablero {
  amount: number;
  method: PaymentMethod;
  payment_date: string | Date;
  status?: string;
}

export interface IngresosTablero {
  month: number;
  previous_month: number;
  by_method: Record<PaymentMethod, number>;
}

export interface ProximoDia {
  date: string;
  arrivals: number;
  departures: number;
}

export interface AlertaTablero {
  type: "DEPARTURE_WITH_BALANCE";
  reservation_id: number;
  room_number: string;
  guest: string;
  balance: number;
}

export interface ReservaSalidaAlerta {
  id: number;
  room: {
    number: number | string;
  };
  client: {
    first_name: string;
    last_name: string;
  };
  balance: number;
  end_date?: string;
  status?: ReservationStatus;
}

/** Suma una cantidad de días calendario en UTC a una fecha YYYY-MM-DD. */
export function sumarDiasYmd(fecha: string, dias: number): string {
  const coincidencia = PATRON_FECHA_YMD.exec(fecha);
  if (!coincidencia || !esFechaValidaYmd(fecha)) {
    throw new Error("Fecha inválida");
  }
  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);
  const ms = Date.UTC(anio, mes - 1, dia) + dias * UN_DIA_MS;
  return new Date(ms).toISOString().slice(0, 10);
}

/** Obtiene el año-mes (YYYY-MM) inmediatamente anterior a una fecha YYYY-MM-DD. */
export function mesAnteriorYmd(fecha: string): string {
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));
  if (mes === 1) {
    return `${String(anio - 1).padStart(4, "0")}-12`;
  }
  return `${String(anio).padStart(4, "0")}-${String(mes - 1).padStart(2, "0")}`;
}

/** Clasifica las reservas de una fecha en llegadas, salidas y en casa según el contrato. */
export function clasificarDia<T extends ReservaTableroBase>(
  fecha: string,
  reservas: readonly T[],
): ClasificacionDia<T> {
  const arrivals: T[] = [];
  const departures: T[] = [];
  const in_house: T[] = [];

  for (const reserva of reservas) {
    if (reserva.start_date === fecha && ESTADOS_LLEGADA.has(reserva.status)) {
      arrivals.push(reserva);
    }
    if (reserva.end_date === fecha && ESTADOS_SALIDA.has(reserva.status)) {
      departures.push(reserva);
    }
    if (
      reserva.status === "CHECKED_IN" &&
      reserva.start_date <= fecha &&
      fecha < reserva.end_date
    ) {
      in_house.push(reserva);
    }
  }

  return { arrivals, departures, in_house };
}

/** Cuenta habitaciones únicas con reserva CONFIRMED o CHECKED_IN cubriendo la noche de la fecha. */
export function habitacionesOcupadas(
  fecha: string,
  reservas: readonly ReservaOcupacion[],
): number {
  const ocupadas = new Set<number>();

  for (const reserva of reservas) {
    if (
      (reserva.status === "CONFIRMED" || reserva.status === "CHECKED_IN") &&
      reserva.start_date <= fecha &&
      fecha < reserva.end_date
    ) {
      const roomId = reserva.room_id ?? reserva.room?.id;
      if (roomId !== undefined) {
        ocupadas.add(roomId);
      }
    }
  }

  return ocupadas.size;
}

/** Calcula la tasa de ocupación entre 0 y 1 evitando división por cero. */
export function calcularTasaOcupacion(
  ocupadas: number,
  totalHabitaciones: number,
): number {
  if (totalHabitaciones <= 0) return 0;
  return Math.round((ocupadas / totalHabitaciones) * 10000) / 10000;
}

/** Agrupa pagos ACTIVE del mes de la fecha (con desglose por método) y del mes anterior. */
export function ingresosPorMes(
  pagos: readonly PagoTablero[],
  fecha: string,
): IngresosTablero {
  const mesActual = fecha.slice(0, 7);
  const mesPrevio = mesAnteriorYmd(fecha);

  let month = 0;
  let previousMonth = 0;
  const byMethod: Record<PaymentMethod, number> = {
    CASH: 0,
    CARD: 0,
    TRANSFER: 0,
  };

  for (const pago of pagos) {
    if (pago.status && pago.status !== "ACTIVE") {
      continue;
    }

    const mesPago = aFechaYmd(pago.payment_date).slice(0, 7);
    const monto = Number(pago.amount);

    if (mesPago === mesActual) {
      month += monto;
      if (pago.method in byMethod) {
        byMethod[pago.method] += monto;
      }
    } else if (mesPago === mesPrevio) {
      previousMonth += monto;
    }
  }

  return {
    month: redondear(month),
    previous_month: redondear(previousMonth),
    by_method: {
      CASH: redondear(byMethod.CASH),
      CARD: redondear(byMethod.CARD),
      TRANSFER: redondear(byMethod.TRANSFER),
    },
  };
}

/** Calcula el conteo de llegadas y salidas esperadas (PENDING, CONFIRMED o CHECKED_IN) para los próximos N días. */
export function proximosDias(
  fecha: string,
  reservas: readonly ReservaTableroBase[],
  dias = 7,
): ProximoDia[] {
  const resultado: ProximoDia[] = [];

  for (let offset = 1; offset <= dias; offset++) {
    const dia = sumarDiasYmd(fecha, offset);
    let arrivals = 0;
    let departures = 0;

    for (const reserva of reservas) {
      if (!ESTADOS_PROXIMOS.has(reserva.status)) continue;
      if (reserva.start_date === dia) arrivals++;
      if (reserva.end_date === dia) departures++;
    }

    resultado.push({
      date: dia,
      arrivals,
      departures,
    });
  }

  return resultado;
}

/** Genera alertas para salidas del día que aún mantienen saldo pendiente mayor a cero. */
export function alertas(
  fecha: string,
  salidas: readonly ReservaSalidaAlerta[],
): AlertaTablero[] {
  return salidas
    .filter(
      (salida) =>
        (!salida.end_date || salida.end_date === fecha) &&
        (!salida.status || ESTADOS_SALIDA.has(salida.status)) &&
        redondear(Number(salida.balance)) > 0,
    )
    .map((salida) => ({
      type: "DEPARTURE_WITH_BALANCE",
      reservation_id: salida.id,
      room_number: String(salida.room.number),
      guest: `${salida.client.first_name} ${salida.client.last_name}`.trim(),
      balance: redondear(Number(salida.balance)),
    }));
}
