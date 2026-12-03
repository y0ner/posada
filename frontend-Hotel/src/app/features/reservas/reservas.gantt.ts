import { HttpErrorResponse } from '@angular/common/http';
import { formatDateOnly, parseDateOnly } from '../../core/utils/fecha';
import {
  ReservationQuoteBreakdownI,
  ReservationQuoteResponseI,
  ReservationResponseI,
  ReservationStatus
} from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import { SeasonResponseI } from '../../models/Season';
import { TipoLlavero, tipoLlaveroDesdeNombre } from '../../ui';

export type FiltroEstadoReserva = 'ALL' | ReservationStatus;

export interface DiaGantt {
  date: string;
  dayName: string;
  dayNumber: number;
  isToday: boolean;
  season: SeasonResponseI | null;
  seasonLabel: string;
  isHighSeason: boolean;
  startsSeasonTransition: boolean;
}

export interface BandaTemporadaGantt {
  seasonId: number | null;
  label: string;
  span: number;
  isHigh: boolean;
  startsTransition: boolean;
}

export interface CeldaLibreGantt {
  tipo: 'libre';
  date: string;
  disponible: boolean;
  isHighSeason: boolean;
  startsSeasonTransition: boolean;
}

export interface CeldaReservaGantt {
  tipo: 'reserva';
  span: number;
  reservation: ReservationResponseI;
  label: string;
  cssClass: string;
  tooltip: string;
  startsBeforeRange: boolean;
  endsAfterRange: boolean;
  highlighted: boolean;
  dimmed: boolean;
}

export type CeldaGantt = CeldaLibreGantt | CeldaReservaGantt;

export interface FilaGantt {
  room: RoomResponseI;
  roomId: number;
  tipoLlavero: TipoLlavero;
  fueraServicio: boolean;
  cells: CeldaGantt[];
}

export interface GrupoDiaMovil {
  date: string;
  isToday: boolean;
  seasonLabel: string;
  isHighSeason: boolean;
  reservations: ReservationResponseI[];
}

export interface ErrorApi {
  mensaje: string;
  campos: Record<string, string>;
}

export interface FilaDesgloseNoche {
  date: string;
  seasonName: string;
  seasonLabel: string;
  isHighSeason: boolean;
  amount: number;
}

const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;
const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic'
] as const;

const ETIQUETAS_ESTADO: Record<ReservationStatus, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmada',
  CHECKED_IN: 'En casa',
  CHECKED_OUT: 'Salió',
  CANCELLED: 'Cancelada'
};

/** Suma o resta días calendario sobre una fecha YYYY-MM-DD sin desplazamientos UTC. */
export function sumarDiasYmd(fechaYmd: string, dias: number): string {
  const fecha = parseDateOnly(fechaYmd);
  const resultado = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
  return formatDateOnly(resultado);
}

/** Devuelve la diferencia en días calendario (hasta - desde) entre dos fechas YYYY-MM-DD. */
export function diferenciaDiasYmd(desdeYmd: string, hastaYmd: string): number {
  const desde = parseDateOnly(desdeYmd);
  const hasta = parseDateOnly(hastaYmd);
  const utcDesde = Date.UTC(desde.getFullYear(), desde.getMonth(), desde.getDate());
  const utcHasta = Date.UTC(hasta.getFullYear(), hasta.getMonth(), hasta.getDate());
  return Math.round((utcHasta - utcDesde) / (24 * 60 * 60 * 1000));
}

/** Formatea una fecha YYYY-MM-DD como número de reserva legible (#R-12). */
export function numeroReservaTexto(id: number): string {
  return `#R-${id}`;
}

/** Devuelve la etiqueta en español del estado de reserva. */
export function etiquetaEstadoReserva(estado: ReservationStatus): string {
  return ETIQUETAS_ESTADO[estado] ?? estado;
}

/** Obtiene el nombre completo del huésped de una reserva o un texto de respaldo. */
export function nombreHuesped(reserva: ReservationResponseI): string {
  const primero = reserva.client?.first_name?.trim() ?? '';
  const ultimo = reserva.client?.last_name?.trim() ?? '';
  const completo = `${primero} ${ultimo}`.trim();
  return completo || `Huésped #${reserva.client_id}`;
}

/** Formatea el botón "Hoy (4 dic)". */
export function etiquetaHoyBoton(hoyYmd: string): string {
  const fecha = parseDateOnly(hoyYmd);
  const dia = fecha.getDate();
  const mes = MESES_CORTOS[fecha.getMonth()];
  return `Hoy (${dia} ${mes})`;
}

/** Formatea el rango de 14 días para la cabecera del cuadro (ej. "4 – 17 dic 2026"). */
export function etiquetaRangoCorto(desdeYmd: string, hastaYmd: string): string {
  const inicio = parseDateOnly(desdeYmd);
  const fin = parseDateOnly(hastaYmd);
  const diaIni = inicio.getDate();
  const mesIni = MESES_CORTOS[inicio.getMonth()];
  const anioIni = inicio.getFullYear();
  const diaFin = fin.getDate();
  const mesFin = MESES_CORTOS[fin.getMonth()];
  const anioFin = fin.getFullYear();

  if (anioIni === anioFin && inicio.getMonth() === fin.getMonth()) {
    return `${diaIni} – ${diaFin} ${mesFin} ${anioFin}`;
  }
  if (anioIni === anioFin) {
    return `${diaIni} ${mesIni} – ${diaFin} ${mesFin} ${anioFin}`;
  }
  return `${diaIni} ${mesIni} ${anioIni} – ${diaFin} ${mesFin} ${anioFin}`;
}

/** Busca la temporada activa aplicable a una fecha YYYY-MM-DD siguiendo la prioridad del backend. */
export function temporadaParaFecha(
  fechaYmd: string,
  seasons: readonly SeasonResponseI[]
): SeasonResponseI | null {
  const coincidentes = seasons
    .filter((temporada) => {
      if (temporada.status && temporada.status !== 'ACTIVE') {
        return false;
      }
      const inicio = formatDateOnly(temporada.start_date);
      const fin = formatDateOnly(temporada.end_date);
      return inicio <= fechaYmd && fechaYmd <= fin;
    })
    .sort((a, b) => {
      const inicioA = formatDateOnly(a.start_date);
      const inicioB = formatDateOnly(b.start_date);
      if (inicioB !== inicioA) {
        return inicioB > inicioA ? 1 : -1;
      }
      return (b.id ?? 0) - (a.id ?? 0);
    });

  return coincidentes[0] ?? null;
}

/** Construye una etiqueta descriptiva para una temporada (ej. "Temporada alta (+30 %)"). */
export function etiquetaTemporada(season: SeasonResponseI | null): string {
  if (!season) {
    return 'Tarifa base';
  }
  const multiplicador = Number(season.price_multiplier);
  if (!Number.isFinite(multiplicador) || multiplicador === 1) {
    return `${season.name} (tarifa base)`;
  }
  const porcentaje = Math.round((multiplicador - 1) * 100);
  const signo = porcentaje > 0 ? '+' : '';
  return `${season.name} (${signo}${porcentaje} %)`;
}

/** Genera las 14 columnas de días del cuadro de ocupación con su temporada. */
export function construirDiasGantt(
  inicioYmd: string,
  hoyYmd: string,
  seasons: readonly SeasonResponseI[],
  cantidadDias = 14
): DiaGantt[] {
  const dias: DiaGantt[] = [];
  let temporadaAnteriorId: number | null = null;

  for (let i = 0; i < cantidadDias; i++) {
    const date = sumarDiasYmd(inicioYmd, i);
    const fecha = parseDateOnly(date);
    const season = temporadaParaFecha(date, seasons);
    const seasonId = season?.id ?? null;
    const isHighSeason = season !== null && Number(season.price_multiplier) > 1;
    const startsSeasonTransition = i > 0 && seasonId !== temporadaAnteriorId;

    dias.push({
      date,
      dayName: DIAS_CORTOS[fecha.getDay()],
      dayNumber: fecha.getDate(),
      isToday: date === hoyYmd,
      season,
      seasonLabel: etiquetaTemporada(season),
      isHighSeason,
      startsSeasonTransition
    });

    temporadaAnteriorId = seasonId;
  }

  return dias;
}

/** Agrupa los 14 días consecutivos por temporada para la fila superior del encabezado. */
export function construirBandasTemporada(dias: readonly DiaGantt[]): BandaTemporadaGantt[] {
  const bandas: BandaTemporadaGantt[] = [];

  for (const dia of dias) {
    const seasonId = dia.season?.id ?? null;
    const ultima = bandas[bandas.length - 1];
    if (ultima && ultima.seasonId === seasonId) {
      ultima.span += 1;
    } else {
      bandas.push({
        seasonId,
        label: dia.seasonLabel,
        span: 1,
        isHigh: dia.isHighSeason,
        startsTransition: dia.startsSeasonTransition
      });
    }
  }

  return bandas;
}

/** Evalúa si una reserva coincide con el término de búsqueda y el filtro de estado. */
export function coincideFiltroReserva(
  reserva: ReservationResponseI,
  busqueda: string,
  estadoFiltro: FiltroEstadoReserva
): boolean {
  if (estadoFiltro !== 'ALL' && reserva.status !== estadoFiltro) {
    return false;
  }

  const termino = busqueda.trim().toLowerCase();
  if (!termino) {
    return true;
  }

  const codigo = numeroReservaTexto(reserva.id).toLowerCase();
  const huesped = nombreHuesped(reserva).toLowerCase();
  const documento = (reserva.client?.document ?? '').toLowerCase();
  const habitacion = String(reserva.room?.number ?? '').toLowerCase();

  return (
    codigo.includes(termino) ||
    `r-${reserva.id}`.includes(termino) ||
    `#${reserva.id}`.includes(termino) ||
    String(reserva.id) === termino ||
    huesped.includes(termino) ||
    documento.includes(termino) ||
    habitacion.includes(termino)
  );
}

/** Determina la clase CSS de color de la barra según el estado de la reserva y alertas del día. */
export function claseBarraReserva(reserva: ReservationResponseI, hoyYmd: string): string {
  const endDate = formatDateOnly(reserva.end_date);
  if (reserva.status === 'CHECKED_IN' && endDate === hoyYmd && Number(reserva.balance) > 0) {
    return 'gantt-barra--sale';
  }

  switch (reserva.status) {
    case 'CHECKED_IN':
      return 'gantt-barra--encasa';
    case 'CONFIRMED':
      return 'gantt-barra--confirmada';
    case 'PENDING':
      return 'gantt-barra--pendiente';
    case 'CHECKED_OUT':
      return 'gantt-barra--salio';
    case 'CANCELLED':
      return 'gantt-barra--cancelada';
  }
}

function compararHabitaciones(a: RoomResponseI, b: RoomResponseI): number {
  const pisoA = Number(a.floor);
  const pisoB = Number(b.floor);
  if (Number.isFinite(pisoA) && Number.isFinite(pisoB) && pisoA !== pisoB) {
    return pisoA - pisoB;
  }
  const numA = Number(a.number);
  const numB = Number(b.number);
  if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
    return numA - numB;
  }
  return String(a.number).localeCompare(String(b.number));
}

/**
 * Construye las filas del cuadro Gantt de 14 días a partir de habitaciones y reservas.
 * Recorta automáticamente las barras que inician antes del rango o terminan después.
 */
export function construirFilasGantt(
  rooms: readonly RoomResponseI[],
  reservations: readonly ReservationResponseI[],
  dias: readonly DiaGantt[],
  hoyYmd: string,
  busqueda = '',
  estadoFiltro: FiltroEstadoReserva = 'ALL'
): FilaGantt[] {
  if (dias.length === 0) {
    return [];
  }

  const inicioRango = dias[0].date;
  const finRangoExclusivo = sumarDiasYmd(dias[dias.length - 1].date, 1);
  const hayFiltroActivo = busqueda.trim().length > 0 || estadoFiltro !== 'ALL';
  const termino = busqueda.trim().toLowerCase();

  const habitacionesActivas = rooms
    .filter((room) => room.status === 'ACTIVE' && room.id !== undefined)
    .sort(compararHabitaciones);

  const filas: FilaGantt[] = [];

  for (const room of habitacionesActivas) {
    const roomId = room.id as number;
    const reservasHabitacion = reservations
      .filter((r) => {
        if (r.room_id !== roomId) {
          return false;
        }
        if (estadoFiltro === 'CANCELLED') {
          return r.status === 'CANCELLED';
        }
        return r.status !== 'CANCELLED';
      })
      .sort((a, b) => {
        const startA = formatDateOnly(a.start_date);
        const startB = formatDateOnly(b.start_date);
        if (startA !== startB) {
          return startA < startB ? -1 : 1;
        }
        return a.id - b.id;
      });

    const cells: CeldaGantt[] = [];
    let tieneCoincidencia = false;
    let col = 0;

    while (col < dias.length) {
      const diaActual = dias[col];
      const reserva = reservasHabitacion.find((r) => {
        const inicio = formatDateOnly(r.start_date);
        const fin = formatDateOnly(r.end_date);
        return inicio <= diaActual.date && diaActual.date < fin;
      });

      if (!reserva) {
        cells.push({
          tipo: 'libre',
          date: diaActual.date,
          disponible: room.available,
          isHighSeason: diaActual.isHighSeason,
          startsSeasonTransition: diaActual.startsSeasonTransition
        });
        col += 1;
        continue;
      }

      const inicioRes = formatDateOnly(reserva.start_date);
      const finRes = formatDateOnly(reserva.end_date);
      const nochesRestantesEnRango = Math.max(1, diferenciaDiasYmd(diaActual.date, finRes));
      let span = Math.min(dias.length - col, nochesRestantesEnRango);

      // Evita desbordes de columnas si hubiera solape anómalo en datos externos.
      for (let offset = 1; offset < span; offset++) {
        const fechaSiguiente = dias[col + offset].date;
        const otraReserva = reservasHabitacion.find((otra) => {
          if (otra.id === reserva.id) {
            return false;
          }
          const iniOtra = formatDateOnly(otra.start_date);
          const finOtra = formatDateOnly(otra.end_date);
          return iniOtra <= fechaSiguiente && fechaSiguiente < finOtra;
        });
        if (otraReserva) {
          span = offset;
          break;
        }
      }

      const coincide = coincideFiltroReserva(reserva, busqueda, estadoFiltro);
      if (coincide) {
        tieneCoincidencia = true;
      }

      const huesped = nombreHuesped(reserva);
      const codigo = numeroReservaTexto(reserva.id);
      const baseLabel = span >= 3 ? `${codigo} · ${huesped}` : huesped;
      const tooltip = `${codigo} · ${huesped} · ${etiquetaEstadoReserva(reserva.status)} (${reserva.nights} noches)`;

      cells.push({
        tipo: 'reserva',
        span,
        reservation: reserva,
        label: baseLabel,
        cssClass: claseBarraReserva(reserva, hoyYmd),
        tooltip,
        startsBeforeRange: inicioRes < inicioRango,
        endsAfterRange: finRes > finRangoExclusivo,
        highlighted: hayFiltroActivo && coincide,
        dimmed: hayFiltroActivo && !coincide
      });

      col += span;
    }

    const coincideHabitacion =
      estadoFiltro === 'ALL' &&
      termino.length > 0 &&
      (String(room.number).toLowerCase().includes(termino) ||
        (room.roomtype?.name ?? '').toLowerCase().includes(termino));

    if (!hayFiltroActivo || tieneCoincidencia || coincideHabitacion) {
      filas.push({
        room,
        roomId,
        tipoLlavero: tipoLlaveroDesdeNombre(room.roomtype?.name),
        fueraServicio: !room.available,
        cells
      });
    }
  }

  return filas;
}

/** Construye la agenda agrupada por día para pantallas móviles a partir del rango de 14 días. */
export function construirAgendaMovil(
  dias: readonly DiaGantt[],
  reservations: readonly ReservationResponseI[],
  busqueda = '',
  estadoFiltro: FiltroEstadoReserva = 'ALL'
): GrupoDiaMovil[] {
  const grupos: GrupoDiaMovil[] = [];

  for (const dia of dias) {
    const delDia = reservations
      .filter((r) => {
        if (estadoFiltro !== 'CANCELLED' && r.status === 'CANCELLED') {
          return false;
        }
        const inicio = formatDateOnly(r.start_date);
        const fin = formatDateOnly(r.end_date);
        if (!(inicio <= dia.date && dia.date < fin)) {
          return false;
        }
        return coincideFiltroReserva(r, busqueda, estadoFiltro);
      })
      .sort((a, b) => {
        const numA = Number(a.room?.number ?? 0);
        const numB = Number(b.room?.number ?? 0);
        if (numA !== numB) {
          return numA - numB;
        }
        return a.id - b.id;
      });

    if (delDia.length > 0) {
      grupos.push({
        date: dia.date,
        isToday: dia.isToday,
        seasonLabel: dia.seasonLabel,
        isHighSeason: dia.isHighSeason,
        reservations: delDia
      });
    }
  }

  return grupos;
}

/** Extrae el mensaje general y errores por campo desde una respuesta HTTP de Posada. */
export function extraerErrorApi(err: unknown, respaldo: string): ErrorApi {
  if (!(err instanceof HttpErrorResponse)) {
    return { mensaje: respaldo, campos: {} };
  }

  if (err.status === 0) {
    return {
      mensaje: 'No se pudo conectar con el servidor.',
      campos: {}
    };
  }

  const cuerpo = (err.error ?? null) as { error?: unknown; fields?: unknown } | null;
  const campos: Record<string, string> = {};

  if (cuerpo && typeof cuerpo.fields === 'object' && cuerpo.fields !== null) {
    for (const [clave, valor] of Object.entries(cuerpo.fields as Record<string, unknown>)) {
      if (typeof valor === 'string' && valor.trim().length > 0) {
        campos[clave] = valor;
      }
    }
  }

  const mensaje =
    cuerpo && typeof cuerpo.error === 'string' && cuerpo.error.trim().length > 0
      ? cuerpo.error
      : respaldo;

  return { mensaje, campos };
}

/** Construye las filas del desglose noche a noche combinando la cotización oficial y las temporadas. */
export function construirDesgloseNoches(
  quote: ReservationQuoteResponseI | null,
  seasons: readonly SeasonResponseI[]
): FilaDesgloseNoche[] {
  if (!quote) {
    return [];
  }

  const mapaTemporadas = new Map<number, SeasonResponseI>();
  for (const temporada of seasons) {
    if (temporada.id !== undefined) {
      mapaTemporadas.set(temporada.id, temporada);
    }
  }

  return quote.breakdown.map((noche: ReservationQuoteBreakdownI) => {
    const temporada = noche.season_id !== null ? mapaTemporadas.get(noche.season_id) : undefined;
    const isHighSeason = temporada !== undefined && Number(temporada.price_multiplier) > 1;
    const seasonName = temporada ? temporada.name : 'Tarifa base';
    const seasonLabel = temporada
      ? isHighSeason
        ? temporada.name
        : `${temporada.name} (${formatDateOnly(temporada.start_date)} – ${formatDateOnly(temporada.end_date)})`
      : 'Tarifa base';

    return {
      date: noche.date,
      seasonName,
      seasonLabel,
      isHighSeason,
      amount: noche.amount
    };
  });
}
