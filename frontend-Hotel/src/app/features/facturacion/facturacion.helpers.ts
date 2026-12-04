import { formatDateOnly } from '../../core/utils/fecha';
import { PaymentMethod } from '../../models/Payment';
import { ReservationResponseI, ReservationStatus } from '../../models/Reservation';
import { PaymentDetalleApi } from './facturacion.api';

export type PeriodoFiltro = 'este_mes' | 'mes_anterior' | 'rango';
export type MetodoPagoFiltro = 'ALL' | PaymentMethod;
export type EstadoPagoFiltro = 'ALL' | 'ACTIVE' | 'CANCELLED';

export interface RangoFechasPeriodo {
  from: string;
  to: string;
  etiqueta: string;
}

export interface TotalesMetodos {
  CASH: number;
  CARD: number;
  TRANSFER: number;
  total: number;
  conteos: {
    CASH: number;
    CARD: number;
    TRANSFER: number;
    total: number;
  };
}

export interface PagoTablaFila {
  pago: PaymentDetalleApi;
  reservaId: number;
  huespedNombre: string;
  huespedId: number | null;
  habitacionNumero: string | null;
  metodoEtiqueta: string;
  estaAnulado: boolean;
}

const MESES_TITULO = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre'
] as const;

const ETIQUETAS_METODO: Record<PaymentMethod, string> = {
  CASH: 'Efectivo',
  CARD: 'Tarjeta',
  TRANSFER: 'Transferencia'
};

const ESTADOS_POR_COBRAR: ReadonlySet<ReservationStatus> = new Set([
  'PENDING',
  'CONFIRMED',
  'CHECKED_IN'
]);

function redondear(valor: number): number {
  return Math.round(valor * 100) / 100;
}

export function normalizarTextoBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function etiquetaMetodoPago(metodo: PaymentMethod): string {
  return ETIQUETAS_METODO[metodo] ?? metodo;
}

/**
 * Calcula las fechas YYYY-MM-DD (inicio y fin de mes) y etiqueta legible para el periodo seleccionado.
 */
export function calcularRangoPeriodo(
  periodo: Exclude<PeriodoFiltro, 'rango'>,
  referencia: Date = new Date()
): RangoFechasPeriodo {
  const anioBase = referencia.getFullYear();
  const mesBase = referencia.getMonth();

  const inicio =
    periodo === 'este_mes'
      ? new Date(anioBase, mesBase, 1)
      : new Date(anioBase, mesBase - 1, 1);
  const fin =
    periodo === 'este_mes'
      ? new Date(anioBase, mesBase + 1, 0)
      : new Date(anioBase, mesBase, 0);

  return {
    from: formatDateOnly(inicio),
    to: formatDateOnly(fin),
    etiqueta: `${MESES_TITULO[inicio.getMonth()]} ${inicio.getFullYear()}`
  };
}

/**
 * Suma los ingresos por método y total general excluyendo pagos anulados (`status === 'CANCELLED'`).
 */
export function calcularTotalesPorMetodo(pagos: readonly PaymentDetalleApi[]): TotalesMetodos {
  let cash = 0;
  let card = 0;
  let transfer = 0;
  let conteoCash = 0;
  let conteoCard = 0;
  let conteoTransfer = 0;

  for (const pago of pagos) {
    if (pago.status !== 'ACTIVE') {
      continue;
    }
    const monto = Number(pago.amount);
    if (!Number.isFinite(monto)) {
      continue;
    }
    if (pago.method === 'CASH') {
      cash += monto;
      conteoCash += 1;
    } else if (pago.method === 'CARD') {
      card += monto;
      conteoCard += 1;
    } else if (pago.method === 'TRANSFER') {
      transfer += monto;
      conteoTransfer += 1;
    }
  }

  return {
    CASH: redondear(cash),
    CARD: redondear(card),
    TRANSFER: redondear(transfer),
    total: redondear(cash + card + transfer),
    conteos: {
      CASH: conteoCash,
      CARD: conteoCard,
      TRANSFER: conteoTransfer,
      total: conteoCash + conteoCard + conteoTransfer
    }
  };
}

/**
 * Filtra reservas por cobrar (`PENDING`, `CONFIRMED` y `CHECKED_IN`) con `balance > 0`
 * y las ordena por fecha de salida ascendente.
 */
export function obtenerCuentasPorCobrar(
  reservas: readonly ReservationResponseI[]
): ReservationResponseI[] {
  return reservas
    .filter((r) => {
      if (!ESTADOS_POR_COBRAR.has(r.status)) {
        return false;
      }
      const saldo = Number(r.balance);
      return Number.isFinite(saldo) && saldo > 0;
    })
    .slice()
    .sort((a, b) => {
      const salidaA = formatDateOnly(a.end_date);
      const salidaB = formatDateOnly(b.end_date);
      if (salidaA !== salidaB) {
        return salidaA.localeCompare(salidaB);
      }
      return a.id - b.id;
    });
}

/**
 * Suma el saldo pendiente de las reservas por cobrar (`PENDING`, `CONFIRMED` y `CHECKED_IN`).
 */
export function calcularSaldoPorCobrar(reservas: readonly ReservationResponseI[]): number {
  let suma = 0;
  for (const reserva of obtenerCuentasPorCobrar(reservas)) {
    suma += Number(reserva.balance);
  }
  return redondear(suma);
}

/**
 * Filtra reservas con saldo por número de reserva, número de habitación o nombre/documento del huésped.
 */
export function filtrarReservasConSaldo(
  reservas: readonly ReservationResponseI[],
  termino: string
): ReservationResponseI[] {
  const conSaldo = obtenerCuentasPorCobrar(reservas);
  const limpio = normalizarTextoBusqueda(termino);
  if (!limpio) {
    return conSaldo;
  }
  const terminoSinPrefijo = limpio.replace(/^#?r-?/, '');

  return conSaldo.filter((r) => {
    const idTexto = String(r.id);
    const codigoReserva = `#r-${idTexto}`;
    const habitacion = r.room ? String(r.room.number) : '';
    const nombreHuesped = r.client
      ? normalizarTextoBusqueda(`${r.client.first_name} ${r.client.last_name}`)
      : '';
    const documento = r.client?.document ? normalizarTextoBusqueda(r.client.document) : '';

    return (
      (terminoSinPrefijo.length > 0 && idTexto.includes(terminoSinPrefijo)) ||
      codigoReserva.includes(limpio) ||
      normalizarTextoBusqueda(habitacion).includes(limpio) ||
      nombreHuesped.includes(limpio) ||
      documento.includes(limpio)
    );
  });
}

/**
 * Filtra los pagos según método y estado seleccionados.
 */
export function filtrarPagos(
  pagos: readonly PaymentDetalleApi[],
  metodo: MetodoPagoFiltro,
  estado: EstadoPagoFiltro
): PaymentDetalleApi[] {
  return pagos.filter((p) => {
    if (metodo !== 'ALL' && p.method !== metodo) {
      return false;
    }
    if (estado !== 'ALL' && p.status !== estado) {
      return false;
    }
    return true;
  });
}

/**
 * Enriquece los pagos con los datos de huésped y habitación provenientes de las reservas cargadas.
 */
export function construirFilasPagos(
  pagos: readonly PaymentDetalleApi[],
  reservasPorId: ReadonlyMap<number, ReservationResponseI>
): PagoTablaFila[] {
  return pagos.map((pago) => {
    const reserva = reservasPorId.get(pago.reservation_id);
    const cliente = reserva?.client;
    const habitacion = reserva?.room;
    const huespedNombre = cliente
      ? `${cliente.first_name} ${cliente.last_name}`.trim()
      : 'Huésped no disponible';

    return {
      pago,
      reservaId: pago.reservation_id,
      huespedNombre,
      huespedId: cliente?.id ?? null,
      habitacionNumero: habitacion ? String(habitacion.number) : null,
      metodoEtiqueta: etiquetaMetodoPago(pago.method),
      estaAnulado: pago.status === 'CANCELLED'
    };
  });
}
