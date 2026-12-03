export const ESTADOS_RESERVA = [
  'PENDING',
  'CONFIRMED',
  'CHECKED_IN',
  'CHECKED_OUT',
  'CANCELLED',
] as const;

export type ReservationStatus = (typeof ESTADOS_RESERVA)[number];

export const ESTADOS_QUE_OCUPAN = ['PENDING', 'CONFIRMED', 'CHECKED_IN'] as const;

export const METODOS_PAGO = ['CASH', 'CARD', 'TRANSFER'] as const;

export type PaymentMethod = (typeof METODOS_PAGO)[number];

export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export interface HabitacionPrecio {
  basePrice: number;
  roomtypeId: number;
}

export interface TemporadaPlano {
  id: number;
  start_date: string;
  end_date: string;
  price_multiplier: number;
  status?: string;
}

export interface TarifaPlano {
  id: number;
  season_id: number;
  roomtype_id: number;
  amount: number;
  currency?: string;
  status?: string;
}

export interface NocheDesglose {
  date: string;
  amount: number;
  season_id: number | null;
  rate_id: number | null;
}

export interface CotizacionResultado {
  nights: number;
  breakdown: NocheDesglose[];
  room_amount: number;
}

export interface RangoFechas {
  start_date: string;
  end_date: string;
}

export interface ItemServicioPlano {
  quantity: number;
  unit_price: number;
  status?: string;
}

export interface PagoPlano {
  amount: number;
  status?: string;
}

export interface MontosReserva {
  services_amount: number;
  total_amount: number;
  paid_amount: number;
  balance: number;
  payment_status: PaymentStatus;
}

const UN_DIA_MS = 24 * 60 * 60 * 1000;
const PATRON_FECHA_YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

const TRANSICIONES_VALIDAS: Record<ReservationStatus, readonly ReservationStatus[]> = {
  PENDING: ['CONFIRMED', 'CHECKED_IN', 'CANCELLED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED'],
  CHECKED_IN: ['CHECKED_OUT'],
  CHECKED_OUT: [],
  CANCELLED: [],
};

/** Redondea un valor monetario a 2 decimales de forma consistente. */
export function redondear(valor: number): number {
  const redondeado = Math.round((valor + Math.sign(valor) * Number.EPSILON) * 100) / 100;
  return redondeado === 0 ? 0 : redondeado;
}

/** Convierte una fecha YYYY-MM-DD a milisegundos UTC o devuelve null si es inválida. */
export function parsearFechaUtcMs(fecha: string): number | null {
  const coincidencia = PATRON_FECHA_YMD.exec(fecha);
  if (!coincidencia) return null;
  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);
  const ms = Date.UTC(anio, mes - 1, dia);
  const verificacion = new Date(ms);
  if (
    verificacion.getUTCFullYear() !== anio ||
    verificacion.getUTCMonth() + 1 !== mes ||
    verificacion.getUTCDate() !== dia
  ) {
    return null;
  }
  return ms;
}

/** Valida que una cadena tenga formato YYYY-MM-DD y corresponda a una fecha real. */
export function esFechaValidaYmd(fecha: string): boolean {
  return parsearFechaUtcMs(fecha) !== null;
}

/** Normaliza una fecha Date o ISO a texto YYYY-MM-DD en UTC. */
export function aFechaYmd(valor: string | Date): string {
  if (valor instanceof Date) {
    return valor.toISOString().slice(0, 10);
  }
  return String(valor).slice(0, 10);
}

/** Devuelve la lista de noches YYYY-MM-DD entre inicio (inclusivo) y fin (exclusivo) en UTC. */
export function nochesEntre(inicio: string, fin: string): string[] {
  const inicioMs = parsearFechaUtcMs(inicio);
  const finMs = parsearFechaUtcMs(fin);
  if (inicioMs === null || finMs === null) {
    throw new Error('Fechas inválidas para calcular noches');
  }
  if (inicioMs >= finMs) return [];

  const noches: string[] = [];
  for (let actual = inicioMs; actual < finMs; actual += UN_DIA_MS) {
    noches.push(new Date(actual).toISOString().slice(0, 10));
  }
  return noches;
}

/** Calcula el precio de una noche aplicando temporada activa más reciente y tarifa o multiplicador. */
export function precioDeNoche(
  fecha: string,
  habitacion: HabitacionPrecio,
  temporadas: readonly TemporadaPlano[],
  tarifas: readonly TarifaPlano[],
): NocheDesglose {
  const basePrice = Number(habitacion.basePrice);
  const temporadasCoincidentes = temporadas
    .filter(
      (t) =>
        (!t.status || t.status === 'ACTIVE') &&
        t.start_date <= fecha &&
        fecha <= t.end_date,
    )
    .sort((a, b) => {
      if (b.start_date !== a.start_date) {
        return b.start_date > a.start_date ? 1 : -1;
      }
      return b.id - a.id;
    });

  const temporada = temporadasCoincidentes[0];
  if (!temporada) {
    return {
      date: fecha,
      amount: redondear(basePrice),
      season_id: null,
      rate_id: null,
    };
  }

  const tarifa = tarifas.find(
    (r) =>
      (!r.status || r.status === 'ACTIVE') &&
      r.season_id === temporada.id &&
      r.roomtype_id === habitacion.roomtypeId,
  );

  if (tarifa) {
    return {
      date: fecha,
      amount: redondear(Number(tarifa.amount)),
      season_id: temporada.id,
      rate_id: tarifa.id,
    };
  }

  return {
    date: fecha,
    amount: redondear(basePrice * Number(temporada.price_multiplier)),
    season_id: temporada.id,
    rate_id: null,
  };
}

/** Cotiza una estancia completa noche por noche y devuelve el total de habitación. */
export function cotizar(
  inicio: string,
  fin: string,
  habitacion: HabitacionPrecio,
  temporadas: readonly TemporadaPlano[],
  tarifas: readonly TarifaPlano[],
): CotizacionResultado {
  const fechas = nochesEntre(inicio, fin);
  const breakdown = fechas.map((fecha) =>
    precioDeNoche(fecha, habitacion, temporadas, tarifas),
  );
  const room_amount = redondear(
    breakdown.reduce((acumulado, noche) => acumulado + noche.amount, 0),
  );
  return {
    nights: breakdown.length,
    breakdown,
    room_amount,
  };
}

/** Determina si dos estancias se solapan usando intervalos semiabiertos [start_date, end_date). */
export function seSolapan(a: RangoFechas, b: RangoFechas): boolean {
  return a.start_date < b.end_date && a.end_date > b.start_date;
}

/** Calcula los montos derivados y el estado de pago de una reserva. */
export function calcularMontos(
  roomAmount: number,
  items: readonly ItemServicioPlano[],
  pagos: readonly PagoPlano[],
): MontosReserva {
  const estancia = redondear(Number(roomAmount));
  const services_amount = redondear(
    items
      .filter((item) => !item.status || item.status === 'ACTIVE')
      .reduce(
        (acumulado, item) => acumulado + Number(item.quantity) * Number(item.unit_price),
        0,
      ),
  );
  const total_amount = redondear(estancia + services_amount);
  const paid_amount = redondear(
    pagos
      .filter((pago) => !pago.status || pago.status === 'ACTIVE')
      .reduce((acumulado, pago) => acumulado + Number(pago.amount), 0),
  );
  const balance = redondear(total_amount - paid_amount);

  let payment_status: PaymentStatus;
  if (total_amount > 0 && paid_amount <= 0) {
    payment_status = 'UNPAID';
  } else if (balance <= 0) {
    payment_status = 'PAID';
  } else {
    payment_status = 'PARTIAL';
  }

  return {
    services_amount,
    total_amount,
    paid_amount,
    balance,
    payment_status,
  };
}

/** Indica si una reserva puede pasar de un estado a otro según el flujo permitido. */
export function puedeTransicionar(
  desde: ReservationStatus,
  hacia: ReservationStatus,
): boolean {
  return TRANSICIONES_VALIDAS[desde]?.includes(hacia) ?? false;
}
