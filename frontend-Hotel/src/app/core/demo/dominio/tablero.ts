import {
  DemoPaymentRow,
  DemoRoomRow,
  PaymentMethod,
  PaymentStatus,
  ReservationStatus,
} from '../tipos';
import { aFechaYmd, parsearFechaUtcMs, redondear } from './reservas';

export interface ReservaTableroResumen {
  id: number;
  room: {
    id: number;
    number: number;
    floor: number;
    roomtype: { name: string };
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

export interface IngresosTablero {
  month: number;
  previous_month: number;
  by_method: Record<PaymentMethod, number>;
}

export interface ProximoDiaTablero {
  date: string;
  arrivals: number;
  departures: number;
}

export interface AlertaTablero {
  type: 'DEPARTURE_WITH_BALANCE';
  reservation_id: number;
  room_number: string;
  guest: string;
  balance: number;
}

export interface RespuestaTablero {
  date: string;
  rooms_total: number;
  occupied: number;
  out_of_service: number;
  occupancy_rate: number;
  arrivals: ReservaTableroResumen[];
  departures: ReservaTableroResumen[];
  in_house: ReservaTableroResumen[];
  revenue: IngresosTablero;
  upcoming: ProximoDiaTablero[];
  alerts: AlertaTablero[];
}

const UN_DIA_MS = 24 * 60 * 60 * 1000;

function sumarDiasYmd(fecha: string, dias: number): string {
  const ms = parsearFechaUtcMs(fecha);
  if (ms === null) {
    throw new Error('Fecha inválida para tablero');
  }
  return new Date(ms + dias * UN_DIA_MS).toISOString().slice(0, 10);
}

function mesAnteriorDe(anioMes: string): string {
  const [anioStr, mesStr] = anioMes.split('-');
  const anio = Number(anioStr);
  const mes = Number(mesStr);
  if (mes === 1) {
    return `${anio - 1}-12`;
  }
  return `${anio}-${String(mes - 1).padStart(2, '0')}`;
}

/** Clasifica las reservas del día en llegadas, salidas y huéspedes en casa. */
export function clasificarDia(
  fecha: string,
  reservas: readonly ReservaTableroResumen[],
): {
  arrivals: ReservaTableroResumen[];
  departures: ReservaTableroResumen[];
  in_house: ReservaTableroResumen[];
} {
  const arrivals = reservas.filter(
    (r) =>
      r.start_date === fecha &&
      (r.status === 'PENDING' || r.status === 'CONFIRMED' || r.status === 'CHECKED_IN'),
  );
  const departures = reservas.filter(
    (r) =>
      r.end_date === fecha &&
      (r.status === 'CHECKED_IN' || r.status === 'CHECKED_OUT'),
  );
  const in_house = reservas.filter(
    (r) =>
      r.status === 'CHECKED_IN' &&
      r.start_date <= fecha &&
      fecha < r.end_date,
  );
  return { arrivals, departures, in_house };
}

/** Cuenta las habitaciones distintas ocupadas la noche `fecha` (CONFIRMED o CHECKED_IN). */
export function habitacionesOcupadas(
  fecha: string,
  reservas: readonly ReservaTableroResumen[],
): number {
  const ids = new Set<number>();
  for (const r of reservas) {
    if (
      (r.status === 'CONFIRMED' || r.status === 'CHECKED_IN') &&
      r.start_date <= fecha &&
      fecha < r.end_date
    ) {
      ids.add(r.room.id);
    }
  }
  return ids.size;
}

/** Calcula los ingresos de pagos activos del mes de `fecha` y del mes anterior. */
export function ingresosPorMes(
  pagos: readonly DemoPaymentRow[],
  fecha: string,
): IngresosTablero {
  const mesActual = fecha.slice(0, 7);
  const mesPrevio = mesAnteriorDe(mesActual);

  let month = 0;
  let previous_month = 0;
  const by_method: Record<PaymentMethod, number> = {
    CASH: 0,
    CARD: 0,
    TRANSFER: 0,
  };

  for (const pago of pagos) {
    if (pago.status !== 'ACTIVE') continue;
    const mesPago = aFechaYmd(pago.payment_date).slice(0, 7);
    const monto = Number(pago.amount);
    if (mesPago === mesActual) {
      month += monto;
      if (pago.method === 'CASH' || pago.method === 'CARD' || pago.method === 'TRANSFER') {
        by_method[pago.method] += monto;
      }
    } else if (mesPago === mesPrevio) {
      previous_month += monto;
    }
  }

  return {
    month: redondear(month),
    previous_month: redondear(previous_month),
    by_method: {
      CASH: redondear(by_method.CASH),
      CARD: redondear(by_method.CARD),
      TRANSFER: redondear(by_method.TRANSFER),
    },
  };
}

/** Resume llegadas y salidas esperadas para los siguientes `dias` días después de `fecha`. */
export function proximosDias(
  fecha: string,
  reservas: readonly ReservaTableroResumen[],
  dias = 7,
): ProximoDiaTablero[] {
  const resultado: ProximoDiaTablero[] = [];
  for (let i = 1; i <= dias; i++) {
    const d = sumarDiasYmd(fecha, i);
    const arrivals = reservas.filter(
      (r) =>
        r.start_date === d &&
        (r.status === 'PENDING' || r.status === 'CONFIRMED' || r.status === 'CHECKED_IN'),
    ).length;
    const departures = reservas.filter(
      (r) => r.end_date === d && r.status !== 'CANCELLED',
    ).length;
    resultado.push({ date: d, arrivals, departures });
  }
  return resultado;
}

/** Genera alertas para salidas del día que conservan saldo pendiente mayor a cero. */
export function alertasDeSalidas(salidas: readonly ReservaTableroResumen[]): AlertaTablero[] {
  return salidas
    .filter((r) => r.balance > 0)
    .map((r) => ({
      type: 'DEPARTURE_WITH_BALANCE' as const,
      reservation_id: r.id,
      room_number: String(r.room.number),
      guest: `${r.client.first_name} ${r.client.last_name}`.trim(),
      balance: redondear(r.balance),
    }));
}

/** Arma la respuesta completa del tablero del día a partir de datos ya filtrados por hotel. */
export function construirTablero(
  fecha: string,
  habitaciones: readonly DemoRoomRow[],
  reservas: readonly ReservaTableroResumen[],
  pagos: readonly DemoPaymentRow[],
): RespuestaTablero {
  const activas = habitaciones.filter((h) => h.status === 'ACTIVE');
  const rooms_total = activas.length;
  const out_of_service = activas.filter((h) => !h.available).length;
  const occupied = habitacionesOcupadas(fecha, reservas);
  const occupancy_rate =
    rooms_total > 0 ? Math.round((occupied / rooms_total) * 10000) / 10000 : 0;

  const { arrivals, departures, in_house } = clasificarDia(fecha, reservas);

  return {
    date: fecha,
    rooms_total,
    occupied,
    out_of_service,
    occupancy_rate,
    arrivals,
    departures,
    in_house,
    revenue: ingresosPorMes(pagos, fecha),
    upcoming: proximosDias(fecha, reservas, 7),
    alerts: alertasDeSalidas(departures),
  };
}
