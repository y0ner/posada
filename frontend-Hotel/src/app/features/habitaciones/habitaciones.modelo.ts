import { HttpErrorResponse } from '@angular/common/http';
import { formatDateOnly, parseDateOnly } from '../../core/utils/fecha';
import { ReservationResponseI } from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import {
  DineroPipe,
  EstadoLlavero,
  FechaCortaPipe,
  TipoLlavero,
  tipoLlaveroDesdeNombre
} from '../../ui';

export type EstadoHabitacionHoy = EstadoLlavero;

export interface HabitacionConEstado {
  room: RoomResponseI;
  tipoLlavero: TipoLlavero;
  estadoHoy: EstadoHabitacionHoy;
  reservaActual: ReservationResponseI | null;
  proximasReservas: ReservationResponseI[];
  proximaLlegada: string | null;
  alertaSaldo: boolean;
  etiquetaLlavero: string;
  subtituloLlavero: string;
  tooltipTitulo: string;
  tooltipLinea1: string;
  tooltipLinea2: string;
  notaTabla: string;
}

export interface GrupoPiso {
  piso: string;
  etiquetaPiso: string;
  resumenTipos: string;
  habitaciones: HabitacionConEstado[];
}

export interface FiltroHabitaciones {
  estado: EstadoHabitacionHoy | 'todas';
  roomtypeId: number | null;
  floor: string | null;
}

export interface ConteosEstado {
  todas: number;
  libre: number;
  ocupada: number;
  llega: number;
  sale: number;
  fuera: number;
}

interface CuerpoErrorApi {
  error?: string;
  fields?: Record<string, string>;
}

const dineroPipe = new DineroPipe();
const fechaCortaPipe = new FechaCortaPipe();

export const ETIQUETAS_ESTADO_HOY: Record<EstadoHabitacionHoy, string> = {
  libre: 'Libre',
  ocupada: 'Ocupada',
  llega: 'Llega hoy',
  sale: 'Sale hoy',
  fuera: 'Fuera de servicio'
};

/**
 * Suma o resta días calendario a una fecha YYYY-MM-DD en hora local sin desplazamiento UTC.
 */
export function sumarDiasYmd(fechaYmd: string, dias: number): string {
  const fecha = parseDateOnly(fechaYmd);
  fecha.setDate(fecha.getDate() + dias);
  return formatDateOnly(fecha);
}

/**
 * Devuelve el nombre completo del huésped asociado a una reserva.
 */
export function nombreHuesped(reservation: ReservationResponseI | null): string {
  if (!reservation?.client) {
    return 'Huésped sin nombre';
  }
  const completo = `${reservation.client.first_name} ${reservation.client.last_name}`.trim();
  return completo || 'Huésped sin nombre';
}

function apellidoHuesped(reservation: ReservationResponseI | null): string {
  const apellido = reservation?.client?.last_name?.trim();
  if (apellido) {
    return apellido;
  }
  const nombre = reservation?.client?.first_name?.trim();
  return nombre || 'Huésped';
}

function fechaSinAnio(fecha: string | Date): string {
  const corta = fechaCortaPipe.transform(fecha);
  return corta.length >= 6 ? corta.slice(0, 6) : corta;
}

function compararPorNumeroHabitacion(a: RoomResponseI, b: RoomResponseI): number {
  const numA = Number(a.number);
  const numB = Number(b.number);
  if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
    return numA - numB;
  }
  return String(a.number).localeCompare(String(b.number), 'es', { numeric: true });
}

function compararPisos(a: string, b: string): number {
  const numA = Number(a);
  const numB = Number(b);
  if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
    return numA - numB;
  }
  return a.localeCompare(b, 'es', { numeric: true });
}

function construirResumenTiposPiso(habitaciones: readonly HabitacionConEstado[]): string {
  const agrupados = new Map<string, number>();
  for (const item of habitaciones) {
    const tipo = item.room.roomtype?.name?.trim() || 'Habitación';
    agrupados.set(tipo, (agrupados.get(tipo) ?? 0) + 1);
  }
  return Array.from(agrupados.entries())
    .map(([tipo, cantidad]) => `${tipo} (${cantidad})`)
    .join(' · ');
}

/**
 * Calcula el estado operativo de hoy de una habitación a partir de su disponibilidad
 * y de las reservas devueltas por la API (`GET /api/reservations?from=hoy&to=mañana` o `?room_id=`).
 */
export function calcularEstadoHabitacionHoy(
  room: RoomResponseI,
  reservations: readonly ReservationResponseI[],
  hoy: string
): HabitacionConEstado {
  const reservasHabitacion = reservations
    .filter((r) => r.room_id === room.id && r.status !== 'CANCELLED')
    .slice()
    .sort((a, b) => {
      const inicioA = formatDateOnly(a.start_date);
      const inicioB = formatDateOnly(b.start_date);
      if (inicioA !== inicioB) {
        return inicioA < inicioB ? -1 : 1;
      }
      return a.id - b.id;
    });

  const reservaSalidaHoy = reservasHabitacion.find(
    (r) => r.status === 'CHECKED_IN' && formatDateOnly(r.end_date) === hoy
  );

  const reservaEnCasa = reservasHabitacion.find(
    (r) =>
      r.status === 'CHECKED_IN' &&
      formatDateOnly(r.start_date) <= hoy &&
      hoy < formatDateOnly(r.end_date)
  );

  const reservaConfirmadaEnCurso = reservasHabitacion.find(
    (r) =>
      r.status === 'CONFIRMED' &&
      formatDateOnly(r.start_date) < hoy &&
      hoy < formatDateOnly(r.end_date)
  );

  const reservaLlegaHoy = reservasHabitacion.find(
    (r) =>
      (r.status === 'PENDING' || r.status === 'CONFIRMED') &&
      formatDateOnly(r.start_date) === hoy
  );

  let estadoHoy: EstadoHabitacionHoy;
  let reservaActual: ReservationResponseI | null = null;

  if (!room.available) {
    estadoHoy = 'fuera';
    reservaActual =
      reservaSalidaHoy ??
      reservaEnCasa ??
      reservaConfirmadaEnCurso ??
      reservaLlegaHoy ??
      null;
  } else if (reservaSalidaHoy) {
    estadoHoy = 'sale';
    reservaActual = reservaSalidaHoy;
  } else if (reservaEnCasa) {
    estadoHoy = 'ocupada';
    reservaActual = reservaEnCasa;
  } else if (reservaConfirmadaEnCurso) {
    estadoHoy = 'ocupada';
    reservaActual = reservaConfirmadaEnCurso;
  } else if (reservaLlegaHoy) {
    estadoHoy = 'llega';
    reservaActual = reservaLlegaHoy;
  } else {
    estadoHoy = 'libre';
  }

  const proximasReservas = reservasHabitacion.filter(
    (r) =>
      r.id !== reservaActual?.id &&
      r.status !== 'CHECKED_OUT' &&
      formatDateOnly(r.start_date) >= hoy
  );

  const primeraLlegada = reservasHabitacion.find(
    (r) =>
      (r.status === 'PENDING' || r.status === 'CONFIRMED') &&
      formatDateOnly(r.start_date) >= hoy
  );
  const proximaLlegada = primeraLlegada ? formatDateOnly(primeraLlegada.start_date) : null;

  const alertaSaldo = estadoHoy === 'sale' && (reservaActual?.balance ?? 0) > 0;
  const tipoNombre = room.roomtype?.name ?? 'Habitación';
  const tipoLlavero = tipoLlaveroDesdeNombre(tipoNombre);
  const precioFormateado = dineroPipe.transform(room.base_price);
  const capacidadTexto = `${room.capacity} pers.`;

  let etiquetaLlavero = capacidadTexto;
  let subtituloLlavero = `Libre · ${precioFormateado}`;
  let tooltipLinea1 = `${capacidadTexto} · ${precioFormateado}`;
  let tooltipLinea2 = 'Disponible hoy';
  let notaTabla = 'Disponible hoy';

  if (estadoHoy === 'fuera') {
    etiquetaLlavero = capacidadTexto;
    subtituloLlavero = 'Fuera de servicio';
    tooltipLinea1 = 'Fuera de servicio';
    tooltipLinea2 = room.description?.trim() || 'No disponible para reservas';
    notaTabla = room.description?.trim() || 'Mantenimiento / bloqueada';
  } else if (estadoHoy === 'sale' && reservaActual) {
    etiquetaLlavero = apellidoHuesped(reservaActual);
    const huesped = nombreHuesped(reservaActual);
    if (alertaSaldo) {
      const saldoTexto = dineroPipe.transform(reservaActual.balance);
      subtituloLlavero = `Saldo ${saldoTexto}`;
      tooltipLinea1 = huesped;
      tooltipLinea2 = `Sale hoy · Saldo ${saldoTexto}`;
      notaTabla = `${huesped} · Saldo ${saldoTexto}`;
    } else {
      subtituloLlavero = 'Sale hoy';
      tooltipLinea1 = huesped;
      tooltipLinea2 = 'Salida programada hoy';
      notaTabla = `${huesped} · Sale hoy`;
    }
  } else if (estadoHoy === 'ocupada' && reservaActual) {
    etiquetaLlavero = apellidoHuesped(reservaActual);
    const huesped = nombreHuesped(reservaActual);
    const salidaCorta = fechaSinAnio(reservaActual.end_date);
    subtituloLlavero = `Sale ${salidaCorta}`;
    tooltipLinea1 = huesped;
    tooltipLinea2 = `En casa · hasta ${salidaCorta}`;
    notaTabla = `${huesped} · hasta ${salidaCorta}`;
  } else if (estadoHoy === 'llega' && reservaActual) {
    etiquetaLlavero = apellidoHuesped(reservaActual);
    const huesped = nombreHuesped(reservaActual);
    const estadoReserva = reservaActual.status === 'CONFIRMED' ? 'Confirmada' : 'Pendiente';
    subtituloLlavero = estadoReserva;
    tooltipLinea1 = huesped;
    tooltipLinea2 = `Llega hoy · ${estadoReserva}`;
    notaTabla = `${huesped} · ${estadoReserva}`;
  }

  return {
    room,
    tipoLlavero,
    estadoHoy,
    reservaActual,
    proximasReservas,
    proximaLlegada,
    alertaSaldo,
    etiquetaLlavero,
    subtituloLlavero,
    tooltipTitulo: `${room.number} · ${tipoNombre}`,
    tooltipLinea1,
    tooltipLinea2,
    notaTabla
  };
}

/**
 * Agrupa las habitaciones por piso ascendente y ordena cada piso por número de habitación.
 */
export function agruparHabitacionesPorPiso(
  habitaciones: readonly HabitacionConEstado[]
): GrupoPiso[] {
  const mapa = new Map<string, HabitacionConEstado[]>();

  for (const item of habitaciones) {
    const piso = String(item.room.floor);
    const grupo = mapa.get(piso);
    if (grupo) {
      grupo.push(item);
    } else {
      mapa.set(piso, [item]);
    }
  }

  return Array.from(mapa.entries())
    .sort(([pisoA], [pisoB]) => compararPisos(pisoA, pisoB))
    .map(([piso, lista]) => {
      const ordenadas = lista
        .slice()
        .sort((a, b) => compararPorNumeroHabitacion(a.room, b.room));
      return {
        piso,
        etiquetaPiso: `Piso ${piso}`,
        resumenTipos: construirResumenTiposPiso(ordenadas),
        habitaciones: ordenadas
      };
    });
}

/**
 * Filtra las habitaciones por estado de hoy, tipo de habitación y piso.
 */
export function filtrarHabitaciones(
  habitaciones: readonly HabitacionConEstado[],
  filtro: FiltroHabitaciones
): HabitacionConEstado[] {
  return habitaciones.filter((item) => {
    if (filtro.estado !== 'todas' && item.estadoHoy !== filtro.estado) {
      return false;
    }
    if (filtro.roomtypeId !== null && item.room.roomtype_id !== filtro.roomtypeId) {
      return false;
    }
    if (filtro.floor !== null && String(item.room.floor) !== filtro.floor) {
      return false;
    }
    return true;
  });
}

/**
 * Calcula los totales de habitaciones por estado operativo de hoy.
 */
export function contarPorEstado(
  habitaciones: readonly HabitacionConEstado[]
): ConteosEstado {
  const conteos: ConteosEstado = {
    todas: habitaciones.length,
    libre: 0,
    ocupada: 0,
    llega: 0,
    sale: 0,
    fuera: 0
  };

  for (const item of habitaciones) {
    conteos[item.estadoHoy] += 1;
  }

  return conteos;
}

/**
 * Extrae el mensaje principal de error devuelto por la API (`error.error?.error`).
 */
export function extraerMensajeError(err: unknown, fallback: string): string {
  if (!(err instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (err.status === 0) {
    return 'No se pudo conectar con el servidor.';
  }
  const cuerpo = (err.error ?? null) as CuerpoErrorApi | null;
  if (cuerpo?.error && cuerpo.error.trim() !== '') {
    return cuerpo.error;
  }
  return fallback;
}

/**
 * Extrae errores por campo de respuestas 400 (`fields`) y asigna conflictos 409
 * de número de habitación duplicado al campo `number`.
 */
export function extraerErroresCampos(err: unknown): Record<string, string> {
  if (!(err instanceof HttpErrorResponse)) {
    return {};
  }
  const cuerpo = (err.error ?? null) as CuerpoErrorApi | null;
  const campos: Record<string, string> = { ...(cuerpo?.fields ?? {}) };

  if (err.status === 409 && !campos['number'] && cuerpo?.error) {
    campos['number'] = cuerpo.error;
  }

  return campos;
}
