import { formatDateOnly } from '../../core/utils/fecha';
import { ClientResponseI } from '../../models/Client';
import { ReservationResponseI } from '../../models/Reservation';
import { EstadoInsignia } from '../../ui';

export type EstadoActualHuesped = 'en_casa' | 'con_reserva' | 'sin_reserva';

export interface ResumenHuesped {
  estadoActual: EstadoActualHuesped;
  etiquetaEstado: string;
  estadoInsignia: EstadoInsignia;
  habitacionActual: string | null;
  reservaActivaId: number | null;
  totalEstancias: number;
  ultimaEstancia: string | null;
  esProxima: boolean;
}

export interface ResumenFinancieroHuesped {
  totalEnEstancias: number;
  totalPagado: number;
  saldoPendiente: number;
  totalEstancias: number;
}

export interface FilaHuesped {
  cliente: ClientResponseI;
  nombreCompleto: string;
  resumen: ResumenHuesped;
}

/**
 * Devuelve el nombre completo normalizado de un huésped.
 */
export function nombreCompletoHuesped(
  cliente: Pick<ClientResponseI, 'first_name' | 'last_name'>
): string {
  return `${cliente.first_name ?? ''} ${cliente.last_name ?? ''}`.trim();
}

/**
 * Deriva el estado actual ("En casa", "Con reserva" o "Sin reserva"),
 * la última estancia y el total de estancias válidas a partir de las reservas del huésped.
 */
export function derivarEstadoHuesped(
  reservas: readonly ReservationResponseI[]
): ResumenHuesped {
  const validas = reservas.filter((r) => r.status !== 'CANCELLED');

  const enCasa = validas
    .filter((r) => r.status === 'CHECKED_IN')
    .sort((a, b) => {
      const fa = formatDateOnly(a.start_date);
      const fb = formatDateOnly(b.start_date);
      if (fa !== fb) {
        return fb.localeCompare(fa);
      }
      return b.id - a.id;
    });

  if (enCasa.length > 0) {
    const actual = enCasa[0];
    return {
      estadoActual: 'en_casa',
      etiquetaEstado: 'En casa',
      estadoInsignia: 'CHECKED_IN',
      habitacionActual: actual.room?.number !== undefined ? String(actual.room.number) : null,
      reservaActivaId: actual.id,
      totalEstancias: validas.length,
      ultimaEstancia: formatDateOnly(actual.start_date),
      esProxima: false
    };
  }

  const conReserva = validas
    .filter((r) => r.status === 'CONFIRMED' || r.status === 'PENDING')
    .sort((a, b) => {
      const fa = formatDateOnly(a.start_date);
      const fb = formatDateOnly(b.start_date);
      if (fa !== fb) {
        return fa.localeCompare(fb);
      }
      if (a.status !== b.status) {
        return a.status === 'CONFIRMED' ? -1 : 1;
      }
      return a.id - b.id;
    });

  if (conReserva.length > 0) {
    const proxima = conReserva[0];
    return {
      estadoActual: 'con_reserva',
      etiquetaEstado: 'Con reserva',
      estadoInsignia: proxima.status === 'CONFIRMED' ? 'CONFIRMED' : 'PENDING',
      habitacionActual: proxima.room?.number !== undefined ? String(proxima.room.number) : null,
      reservaActivaId: proxima.id,
      totalEstancias: validas.length,
      ultimaEstancia: formatDateOnly(proxima.start_date),
      esProxima: true
    };
  }

  const pasadas = validas
    .filter((r) => r.status === 'CHECKED_OUT')
    .sort((a, b) => {
      const fa = formatDateOnly(a.end_date);
      const fb = formatDateOnly(b.end_date);
      if (fa !== fb) {
        return fb.localeCompare(fa);
      }
      return b.id - a.id;
    });

  return {
    estadoActual: 'sin_reserva',
    etiquetaEstado: 'Sin reserva',
    estadoInsignia: 'fuera',
    habitacionActual: null,
    reservaActivaId: null,
    totalEstancias: validas.length,
    ultimaEstancia: pasadas.length > 0 ? formatDateOnly(pasadas[0].end_date) : null,
    esProxima: false
  };
}

/**
 * Calcula total en estancias, total pagado y saldo pendiente sumando
 * las reservas no canceladas del huésped.
 */
export function calcularResumenFinancieroHuesped(
  reservas: readonly ReservationResponseI[]
): ResumenFinancieroHuesped {
  const noCanceladas = reservas.filter((r) => r.status !== 'CANCELLED');
  let totalEnEstancias = 0;
  let totalPagado = 0;
  let saldoPendiente = 0;

  for (const reserva of noCanceladas) {
    totalEnEstancias += Number(reserva.total_amount ?? 0);
    totalPagado += Number(reserva.paid_amount ?? 0);
    saldoPendiente += Number(reserva.balance ?? 0);
  }

  return {
    totalEnEstancias: Math.round(totalEnEstancias * 100) / 100,
    totalPagado: Math.round(totalPagado * 100) / 100,
    saldoPendiente: Math.round(saldoPendiente * 100) / 100,
    totalEstancias: noCanceladas.length
  };
}

/**
 * Extrae las nacionalidades únicas y ordenadas alfabéticamente en español.
 */
export function extraerNacionalidades(clientes: readonly ClientResponseI[]): string[] {
  const unicas = new Set<string>();
  for (const cliente of clientes) {
    const valor = cliente.nationality?.trim();
    if (valor) {
      unicas.add(valor);
    }
  }
  return Array.from(unicas).sort((a, b) => a.localeCompare(b, 'es'));
}

/**
 * Filtra la lista de huéspedes por nacionalidad seleccionada ('todas' devuelve todos).
 */
export function filtrarClientesPorNacionalidad<T extends { cliente: ClientResponseI }>(
  filas: readonly T[],
  nacionalidad: string
): T[] {
  if (!nacionalidad || nacionalidad === 'todas') {
    return [...filas];
  }
  const objetivo = nacionalidad.trim().toLowerCase();
  return filas.filter((f) => (f.cliente.nationality ?? '').trim().toLowerCase() === objetivo);
}
