import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, ValidationErrors } from '@angular/forms';
import { formatDateOnly } from '../../core/utils/fecha';
import { RateResponseI } from '../../models/Rate';
import { RoomResponseI } from '../../models/Room';
import { RoomTypeResponseI } from '../../models/RoomType';
import { SeasonResponseI } from '../../models/Season';

export interface ErrorApiCatalogo {
  status: number;
  message: string;
  fields: Record<string, string>;
}

interface CuerpoErrorApi {
  error?: string;
  fields?: Record<string, string>;
}

const MS_POR_DIA = 24 * 60 * 60 * 1000;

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

const INICIALES_MESES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'] as const;

/**
 * Extrae el código HTTP, mensaje general y errores por campo desde una respuesta HTTP de error.
 */
export function extraerErrorApi(err: unknown, mensajePorDefecto: string): ErrorApiCatalogo {
  if (!(err instanceof HttpErrorResponse)) {
    return {
      status: 0,
      message: mensajePorDefecto,
      fields: {}
    };
  }

  if (err.status === 0) {
    return {
      status: 0,
      message: 'No se pudo conectar con el servidor.',
      fields: {}
    };
  }

  const cuerpo = (err.error ?? null) as CuerpoErrorApi | null;
  const fields: Record<string, string> = {};

  if (cuerpo?.fields && typeof cuerpo.fields === 'object') {
    for (const [clave, valor] of Object.entries(cuerpo.fields)) {
      if (typeof valor === 'string' && valor.trim().length > 0) {
        fields[clave] = valor;
      }
    }
  }

  return {
    status: err.status,
    message: typeof cuerpo?.error === 'string' && cuerpo.error.trim() ? cuerpo.error : mensajePorDefecto,
    fields
  };
}

export interface ResultadoErrorDrawer {
  fields: Record<string, string>;
  bannerError: string | null;
  isConflict: boolean;
  conflictMessage: string | null;
}

/**
 * Clasifica un error HTTP para un Drawer de formulario: separa errores de campos visibles,
 * conflictos 409 y mensajes generales cuando ningún campo visible captura el error.
 */
export function distribuirErrorServidor(
  err: unknown,
  mensajePorDefecto: string,
  camposVisibles: readonly string[]
): ResultadoErrorDrawer {
  const detalle = extraerErrorApi(err, mensajePorDefecto);
  const camposPermitidos = new Set(camposVisibles);
  const fields: Record<string, string> = {};
  const extras: string[] = [];

  for (const [clave, valor] of Object.entries(detalle.fields)) {
    if (camposPermitidos.has(clave)) {
      fields[clave] = valor;
    } else {
      extras.push(valor);
    }
  }

  if (Object.keys(fields).length > 0) {
    return {
      fields,
      bannerError: extras.length > 0 ? extras.join(' ') : null,
      isConflict: false,
      conflictMessage: null
    };
  }

  if (detalle.status === 409) {
    return {
      fields: {},
      bannerError: null,
      isConflict: true,
      conflictMessage: detalle.message
    };
  }

  return {
    fields: {},
    bannerError: extras.length > 0 ? extras.join(' ') : detalle.message,
    isConflict: false,
    conflictMessage: null
  };
}

/**
 * Valida que un control de texto tenga contenido real tras recortar espacios.
 */
export function validadorTextoRequerido(control: AbstractControl): ValidationErrors | null {
  const valor = control.value;
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    return { required: true };
  }
  return null;
}

/**
 * Valida que un valor numérico ingresado sea un número entero (ignora valores nulos/vacíos).
 */
export function validadorEntero(control: AbstractControl): ValidationErrors | null {
  const valor = control.value;
  if (valor === null || valor === undefined || valor === '') {
    return null;
  }
  const numero = Number(valor);
  if (!Number.isFinite(numero) || !Number.isInteger(numero)) {
    return { integer: true };
  }
  return null;
}

/**
 * Valida que un valor numérico ingresado sea estrictamente mayor a cero.
 */
export function validadorMayorQueCero(control: AbstractControl): ValidationErrors | null {
  const valor = control.value;
  if (valor === null || valor === undefined || valor === '') {
    return null;
  }
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero <= 0) {
    return { positive: true };
  }
  return null;
}

/**
 * Redondea un monto monetario a dos decimales.
 */
export function redondearMoneda(valor: number): number {
  const redondeado = Math.round((valor + Math.sign(valor) * Number.EPSILON) * 100) / 100;
  return redondeado === 0 ? 0 : redondeado;
}

/**
 * Convierte una fecha `YYYY-MM-DD` o `Date` en un índice entero de día UTC.
 */
export function parsearDiaUtc(valor: string | Date): number {
  const ymd = formatDateOnly(valor);
  const [anio, mes, dia] = ymd.split('-').map(Number);
  return Math.floor(Date.UTC(anio, mes - 1, dia) / MS_POR_DIA);
}

/**
 * Convierte un índice entero de día UTC en cadena `YYYY-MM-DD`.
 */
export function formatearDiaUtc(diaUtc: number): string {
  const fecha = new Date(diaUtc * MS_POR_DIA);
  const anio = fecha.getUTCFullYear();
  const mes = String(fecha.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getUTCDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/**
 * Calcula los días inclusivos entre dos fechas `YYYY-MM-DD`.
 */
export function contarDiasInclusivos(inicio: string | Date, fin: string | Date): number {
  const diff = parsearDiaUtc(fin) - parsearDiaUtc(inicio) + 1;
  return diff > 0 ? diff : 0;
}

export type CategoriaTemporada = 'baja' | 'media' | 'alta';

export interface MesLineaTiempo {
  clave: string;
  etiquetaCorta: string;
  inicial: string;
  anio: number;
  mostrarAnio: boolean;
  anchoPct: number;
}

export interface BandaTemporada {
  season: SeasonResponseI;
  startClamped: string;
  endClamped: string;
  leftPct: number;
  widthPct: number;
  diasEnVentana: number;
  categoria: CategoriaTemporada;
}

export interface HuecoTemporada {
  startDate: string;
  endDate: string;
  leftPct: number;
  widthPct: number;
  dias: number;
}

export interface LineaTiempoTemporadas {
  inicioVentana: string;
  finVentana: string;
  totalDias: number;
  meses: MesLineaTiempo[];
  bandas: BandaTemporada[];
  huecos: HuecoTemporada[];
  diasCubiertos: number;
  diasSinTemporada: number;
}

export function clasificarTemporada(multiplicador: number): CategoriaTemporada {
  if (multiplicador > 1) {
    return 'alta';
  }
  if (multiplicador < 1) {
    return 'baja';
  }
  return 'media';
}

/**
 * Construye la línea de tiempo de los próximos 12 meses (desde el inicio del mes actual)
 * con las temporadas activas como bandas y los huecos sin temporada detectados.
 */
export function construirLineaTiempoTemporadas(
  temporadas: readonly SeasonResponseI[],
  fechaReferencia: Date = new Date()
): LineaTiempoTemporadas {
  const anioInicio = fechaReferencia.getFullYear();
  const mesInicio = fechaReferencia.getMonth();

  const inicioDia = Math.floor(Date.UTC(anioInicio, mesInicio, 1) / MS_POR_DIA);
  const finDia = Math.floor(Date.UTC(anioInicio, mesInicio + 12, 0) / MS_POR_DIA);
  const totalDias = finDia - inicioDia + 1;

  const meses: MesLineaTiempo[] = [];
  for (let i = 0; i < 12; i += 1) {
    const fechaMes = new Date(Date.UTC(anioInicio, mesInicio + i, 1));
    const fechaFinMes = new Date(Date.UTC(anioInicio, mesInicio + i + 1, 0));
    const diasMes = fechaFinMes.getUTCDate();
    const indiceMes = fechaMes.getUTCMonth();
    const anioMes = fechaMes.getUTCFullYear();
    meses.push({
      clave: `${anioMes}-${String(indiceMes + 1).padStart(2, '0')}`,
      etiquetaCorta: MESES_CORTOS[indiceMes],
      inicial: INICIALES_MESES[indiceMes],
      anio: anioMes,
      mostrarAnio: i === 0 || indiceMes === 0,
      anchoPct: (diasMes / totalDias) * 100
    });
  }

  const activas = temporadas
    .filter((temporada) => temporada.status !== 'INACTIVE')
    .slice()
    .sort((a, b) => formatDateOnly(a.start_date).localeCompare(formatDateOnly(b.start_date)));

  const bandas: BandaTemporada[] = [];
  const intervalosCubiertos: { start: number; end: number }[] = [];

  for (const season of activas) {
    const inicioSeason = parsearDiaUtc(season.start_date);
    const finSeason = parsearDiaUtc(season.end_date);
    if (Number.isNaN(inicioSeason) || Number.isNaN(finSeason)) {
      continue;
    }

    const start = Math.max(inicioSeason, inicioDia);
    const end = Math.min(finSeason, finDia);
    if (start > end) {
      continue;
    }

    const diasEnVentana = end - start + 1;
    bandas.push({
      season,
      startClamped: formatearDiaUtc(start),
      endClamped: formatearDiaUtc(end),
      leftPct: ((start - inicioDia) / totalDias) * 100,
      widthPct: (diasEnVentana / totalDias) * 100,
      diasEnVentana,
      categoria: clasificarTemporada(Number(season.price_multiplier))
    });
    intervalosCubiertos.push({ start, end });
  }

  intervalosCubiertos.sort((a, b) => a.start - b.start || a.end - b.end);

  const huecos: HuecoTemporada[] = [];
  let cursor = inicioDia;

  for (const intervalo of intervalosCubiertos) {
    if (intervalo.start > cursor) {
      const finHueco = intervalo.start - 1;
      const diasHueco = finHueco - cursor + 1;
      huecos.push({
        startDate: formatearDiaUtc(cursor),
        endDate: formatearDiaUtc(finHueco),
        leftPct: ((cursor - inicioDia) / totalDias) * 100,
        widthPct: (diasHueco / totalDias) * 100,
        dias: diasHueco
      });
    }
    if (intervalo.end >= cursor) {
      cursor = intervalo.end + 1;
    }
  }

  if (cursor <= finDia) {
    const diasHueco = finDia - cursor + 1;
    huecos.push({
      startDate: formatearDiaUtc(cursor),
      endDate: formatearDiaUtc(finDia),
      leftPct: ((cursor - inicioDia) / totalDias) * 100,
      widthPct: (diasHueco / totalDias) * 100,
      dias: diasHueco
    });
  }

  const diasSinTemporada = huecos.reduce((acum, hueco) => acum + hueco.dias, 0);

  return {
    inicioVentana: formatearDiaUtc(inicioDia),
    finVentana: formatearDiaUtc(finDia),
    totalDias,
    meses,
    bandas,
    huecos,
    diasCubiertos: totalDias - diasSinTemporada,
    diasSinTemporada
  };
}

export interface CeldaMatrizTarifa {
  season: SeasonResponseI;
  roomType: RoomTypeResponseI;
  rate: RateResponseI | null;
  tieneTarifa: boolean;
  esPorMultiplicador: boolean;
  sinHabitacionesBase: boolean;
  monto: number | null;
  montoMaximo: number | null;
  moneda: string;
}

export interface FilaMatrizTarifa {
  roomType: RoomTypeResponseI;
  preciosBase: number[];
  precioBaseUnico: number | null;
  celdas: CeldaMatrizTarifa[];
}

export interface MatrizTarifas {
  temporadas: SeasonResponseI[];
  filas: FilaMatrizTarifa[];
  totalCeldas: number;
  celdasConTarifa: number;
  celdasPorMultiplicador: number;
}

/**
 * Construye la matriz temporada × tipo de habitación.
 * Si no existe tarifa explícita para la celda, calcula el precio de respaldo
 * (`base_price × price_multiplier`) a partir de las habitaciones del tipo en el hotel.
 */
export function construirMatrizTarifas(
  temporadas: readonly SeasonResponseI[],
  tipos: readonly RoomTypeResponseI[],
  tarifas: readonly RateResponseI[],
  habitaciones: readonly RoomResponseI[]
): MatrizTarifas {
  const temporadasActivas = temporadas
    .filter((temporada) => temporada.status !== 'INACTIVE')
    .slice()
    .sort((a, b) => {
      const cmp = formatDateOnly(a.start_date).localeCompare(formatDateOnly(b.start_date));
      return cmp !== 0 ? cmp : (a.id ?? 0) - (b.id ?? 0);
    });

  const tiposActivos = tipos
    .filter((tipo) => tipo.status !== 'INACTIVE')
    .slice()
    .sort((a, b) => (a.id ?? 0) - (b.id ?? 0));

  const tarifasPorClave = new Map<string, RateResponseI>();
  for (const tarifa of tarifas) {
    if (tarifa.status === 'INACTIVE') {
      continue;
    }
    const clave = `${tarifa.season_id}:${tarifa.roomtype_id}`;
    if (!tarifasPorClave.has(clave)) {
      tarifasPorClave.set(clave, tarifa);
    }
  }

  const preciosPorTipo = new Map<number, number[]>();
  for (const hab of habitaciones) {
    if (hab.status === 'INACTIVE') {
      continue;
    }
    const precio = Number(hab.base_price);
    if (!Number.isFinite(precio)) {
      continue;
    }
    const lista = preciosPorTipo.get(hab.roomtype_id) ?? [];
    if (!lista.includes(precio)) {
      lista.push(precio);
    }
    preciosPorTipo.set(hab.roomtype_id, lista);
  }
  for (const lista of preciosPorTipo.values()) {
    lista.sort((a, b) => a - b);
  }

  let celdasConTarifa = 0;
  let celdasPorMultiplicador = 0;

  const filas: FilaMatrizTarifa[] = tiposActivos.map((roomType) => {
    const preciosBase = roomType.id !== undefined ? (preciosPorTipo.get(roomType.id) ?? []) : [];
    const precioBaseUnico = preciosBase.length === 1 ? preciosBase[0] : null;

    const celdas: CeldaMatrizTarifa[] = temporadasActivas.map((season) => {
      const clave = `${season.id}:${roomType.id}`;
      const rate = tarifasPorClave.get(clave) ?? null;

      if (rate) {
        celdasConTarifa += 1;
        return {
          season,
          roomType,
          rate,
          tieneTarifa: true,
          esPorMultiplicador: false,
          sinHabitacionesBase: false,
          monto: Number(rate.amount),
          montoMaximo: null,
          moneda: rate.currency || 'COP'
        };
      }

      celdasPorMultiplicador += 1;
      const multiplicador = Number(season.price_multiplier);
      if (preciosBase.length === 0) {
        return {
          season,
          roomType,
          rate: null,
          tieneTarifa: false,
          esPorMultiplicador: true,
          sinHabitacionesBase: true,
          monto: null,
          montoMaximo: null,
          moneda: 'COP'
        };
      }

      const montoMin = redondearMoneda(preciosBase[0] * multiplicador);
      const montoMax =
        preciosBase.length > 1
          ? redondearMoneda(preciosBase[preciosBase.length - 1] * multiplicador)
          : null;

      return {
        season,
        roomType,
        rate: null,
        tieneTarifa: false,
        esPorMultiplicador: true,
        sinHabitacionesBase: false,
        monto: montoMin,
        montoMaximo: montoMax !== null && montoMax !== montoMin ? montoMax : null,
        moneda: 'COP'
      };
    });

    return {
      roomType,
      preciosBase,
      precioBaseUnico,
      celdas
    };
  });

  return {
    temporadas: temporadasActivas,
    filas,
    totalCeldas: filas.length * temporadasActivas.length,
    celdasConTarifa,
    celdasPorMultiplicador
  };
}
