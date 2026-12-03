import { parseDateOnly } from '../../core/utils/fecha';
import { PaymentStatus } from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import {
  EstadoLlavero,
  TipoLlavero,
  tipoLlaveroDesdeNombre
} from '../../ui';
import { ReservaTableroResumen, RespuestaTablero } from './tablero.api';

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

const MESES_LARGOS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre'
] as const;

const DIAS_SEMANA_CORTOS = [
  'Dom',
  'Lun',
  'Mar',
  'Mié',
  'Jue',
  'Vie',
  'Sáb'
] as const;

export interface GanchoTablero {
  habitacion: RoomResponseI;
  numero: string;
  tipo: TipoLlavero;
  nombreTipo: string;
  estado: EstadoLlavero;
  alerta: boolean;
  etiqueta: string;
  subtitulo: string;
  etiquetaEstado: string;
  reserva: ReservaTableroResumen | null;
  reservaSiguiente: ReservaTableroResumen | null;
  ruta: string[];
  queryParams?: Record<string, string | number>;
  tituloDetalle: string;
  lineaDetalle1: string;
  lineaDetalle2: string;
}

export interface PisoTablero {
  piso: string;
  etiquetaPiso: string;
  rango: string;
  resumen: string;
  ganchos: GanchoTablero[];
}

export interface ConteoEstadosTablero {
  libre: number;
  ocupada: number;
  llega: number;
  sale: number;
  fuera: number;
}

export interface TipoLeyendaTablero {
  tipo: TipoLlavero;
  nombre: string;
}

const ORDEN_TIPOS: Record<TipoLlavero, number> = {
  sencilla: 1,
  doble: 2,
  familiar: 3,
  suite: 4
};

const TIPOS_POR_DEFECTO: readonly TipoLeyendaTablero[] = [
  { tipo: 'sencilla', nombre: 'Sencilla' },
  { tipo: 'doble', nombre: 'Doble' },
  { tipo: 'familiar', nombre: 'Familiar' },
  { tipo: 'suite', nombre: 'Suite' }
];

/**
 * Formatea un valor numérico COP con el formato estándar `$ 240.000`.
 */
export function formatearDineroCop(valor: number): string {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) {
    return '$ 0';
  }
  const absoluto = Math.abs(numero);
  const centavos = Math.round(absoluto * 100) % 100;
  const tieneDecimales = centavos !== 0;

  const formateado = new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: tieneDecimales ? 2 : 0,
    maximumFractionDigits: 2
  }).format(absoluto);

  return numero < 0 ? `- $ ${formateado}` : `$ ${formateado}`;
}

/**
 * Formatea `YYYY-MM-DD` como `6 dic` sin desplazamiento de zona horaria.
 */
export function formatearDiaMes(fecha: string): string {
  const d = parseDateOnly(fecha);
  if (Number.isNaN(d.getTime())) {
    return fecha;
  }
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`;
}

/**
 * Devuelve la abreviatura de mes con punto (`dic.`) para la línea de resumen.
 */
export function formatearMesCortoConPunto(fecha: string): string {
  const d = parseDateOnly(fecha);
  if (Number.isNaN(d.getTime())) {
    return 'mes';
  }
  return `${MESES_CORTOS[d.getMonth()]}.`;
}

/**
 * Devuelve el nombre del mes en minúsculas (`diciembre`).
 */
export function formatearNombreMes(fecha: string): string {
  const d = parseDateOnly(fecha);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  return MESES_LARGOS[d.getMonth()];
}

/**
 * Devuelve el nombre del mes anterior capitalizado (`Noviembre`).
 */
export function formatearNombreMesAnterior(fecha: string): string {
  const d = parseDateOnly(fecha);
  if (Number.isNaN(d.getTime())) {
    return 'Mes anterior';
  }
  const indiceAnterior = (d.getMonth() + 11) % 12;
  const nombre = MESES_LARGOS[indiceAnterior];
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
}

/**
 * Devuelve el día de la semana corto en español (`Lun`, `Mar`, ...).
 */
export function formatearDiaSemanaCorto(fecha: string): string {
  const d = parseDateOnly(fecha);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  return DIAS_SEMANA_CORTOS[d.getDay()];
}

function nombreCompletoCliente(client: { first_name: string; last_name: string }): string {
  return `${client.first_name} ${client.last_name}`.trim() || 'Huésped';
}

function textoPagoCorto(estado: PaymentStatus): string {
  if (estado === 'PAID') {
    return 'Pagada';
  }
  if (estado === 'PARTIAL') {
    return 'Pago parcial';
  }
  return 'Sin pago';
}

function compararTextoONumero(a: string | number, b: string | number): number {
  const numA = Number(a);
  const numB = Number(b);
  if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
    return numA - numB;
  }
  return String(a).localeCompare(String(b), 'es', { numeric: true });
}

/**
 * Calcula el estado visual y operativo de un gancho del tablero de llaves
 * a partir de una habitación y la respuesta de `/api/dashboard`.
 */
export function calcularEstadoGancho(
  habitacion: RoomResponseI,
  tablero: RespuestaTablero
): GanchoTablero {
  const roomId = habitacion.id;
  const numero = String(habitacion.number);
  const nombreTipo = habitacion.roomtype?.name?.trim() || 'Sencilla';
  const tipo = tipoLlaveroDesdeNombre(nombreTipo);

  if (!habitacion.available) {
    return {
      habitacion,
      numero,
      tipo,
      nombreTipo,
      estado: 'fuera',
      alerta: false,
      etiqueta: 'Fuera serv.',
      subtitulo: 'No disponible',
      etiquetaEstado: 'Fuera de servicio',
      reserva: null,
      reservaSiguiente: null,
      ruta: roomId !== undefined ? ['/habitaciones', String(roomId)] : ['/habitaciones'],
      tituloDetalle: `Hab. ${numero} · ${nombreTipo}`,
      lineaDetalle1: 'Fuera de servicio',
      lineaDetalle2: habitacion.description?.trim() || 'No disponible para reservas'
    };
  }

  const salidaActiva =
    roomId !== undefined
      ? tablero.departures.find((r) => r.room.id === roomId && r.status === 'CHECKED_IN')
      : undefined;
  const enCasa =
    roomId !== undefined ? tablero.in_house.find((r) => r.room.id === roomId) : undefined;
  const llegada =
    roomId !== undefined
      ? tablero.arrivals.find((r) => r.room.id === roomId && r.status !== 'CHECKED_IN')
      : undefined;

  if (salidaActiva) {
    const alerta = salidaActiva.balance > 0;
    const apellido = salidaActiva.client.last_name?.trim() || salidaActiva.client.first_name?.trim() || 'Huésped';
    return {
      habitacion,
      numero,
      tipo,
      nombreTipo,
      estado: 'sale',
      alerta,
      etiqueta: apellido,
      subtitulo: alerta ? `Saldo ${formatearDineroCop(salidaActiva.balance)}` : 'Sale hoy',
      etiquetaEstado: 'Sale hoy',
      reserva: salidaActiva,
      reservaSiguiente: llegada ?? null,
      ruta: ['/reservas', String(salidaActiva.id)],
      tituloDetalle: `Hab. ${numero} · ${nombreTipo}${alerta ? ' (Alerta)' : ''}`,
      lineaDetalle1: `Sale: ${nombreCompletoCliente(salidaActiva.client)}`,
      lineaDetalle2: alerta
        ? `Saldo pendiente: ${formatearDineroCop(salidaActiva.balance)}`
        : llegada
          ? `Llega luego: ${nombreCompletoCliente(llegada.client)}`
          : 'Pagada · Lista para check-out'
    };
  }

  if (enCasa) {
    const apellido = enCasa.client.last_name?.trim() || enCasa.client.first_name?.trim() || 'Huésped';
    return {
      habitacion,
      numero,
      tipo,
      nombreTipo,
      estado: 'ocupada',
      alerta: false,
      etiqueta: apellido,
      subtitulo: `En casa → ${formatearDiaMes(enCasa.end_date)}`,
      etiquetaEstado: 'Ocupada',
      reserva: enCasa,
      reservaSiguiente: null,
      ruta: ['/reservas', String(enCasa.id)],
      tituloDetalle: `Hab. ${numero} · ${nombreTipo}`,
      lineaDetalle1: nombreCompletoCliente(enCasa.client),
      lineaDetalle2:
        `Del ${formatearDiaMes(enCasa.start_date)} al ${formatearDiaMes(enCasa.end_date)} · ` +
        (enCasa.balance > 0
          ? `Saldo ${formatearDineroCop(enCasa.balance)}`
          : `Pagada (${formatearDineroCop(enCasa.total_amount)})`)
    };
  }

  if (llegada) {
    const apellido = llegada.client.last_name?.trim() || llegada.client.first_name?.trim() || 'Huésped';
    const textoNoches = llegada.nights === 1 ? '1 noche' : `${llegada.nights} noches`;
    return {
      habitacion,
      numero,
      tipo,
      nombreTipo,
      estado: 'llega',
      alerta: false,
      etiqueta: apellido,
      subtitulo: `${textoNoches} · #${llegada.id}`,
      etiquetaEstado: 'Llega hoy',
      reserva: llegada,
      reservaSiguiente: null,
      ruta: ['/reservas', String(llegada.id)],
      tituloDetalle: `Hab. ${numero} · ${nombreTipo}`,
      lineaDetalle1: nombreCompletoCliente(llegada.client),
      lineaDetalle2: `Llega (${formatearDiaMes(llegada.start_date)}–${formatearDiaMes(llegada.end_date)}) · ${textoPagoCorto(llegada.payment_status)}`
    };
  }

  return {
    habitacion,
    numero,
    tipo,
    nombreTipo,
    estado: 'libre',
    alerta: false,
    etiqueta: 'Disponible',
    subtitulo: 'Libre',
    etiquetaEstado: 'Libre',
    reserva: null,
    reservaSiguiente: null,
    ruta: ['/reservas/nueva'],
    queryParams:
      roomId !== undefined ? { habitacion: roomId, desde: tablero.date } : { desde: tablero.date },
    tituloDetalle: `Hab. ${numero} · ${nombreTipo}`,
    lineaDetalle1: `${habitacion.capacity} ${habitacion.capacity === 1 ? 'huésped' : 'huéspedes'} · ${formatearDineroCop(habitacion.base_price)}/noche`,
    lineaDetalle2: 'Llave colgada · Lista hoy'
  };
}

function construirResumenPiso(ganchos: readonly GanchoTablero[]): string {
  const conteos = contarEstadosLista(ganchos);
  const partes: string[] = [];
  if (conteos.libre > 0) {
    partes.push(conteos.libre === 1 ? '1 libre' : `${conteos.libre} libres`);
  }
  if (conteos.llega > 0) {
    partes.push(conteos.llega === 1 ? '1 llega' : `${conteos.llega} llegan`);
  }
  if (conteos.sale > 0) {
    partes.push(conteos.sale === 1 ? '1 sale' : `${conteos.sale} salen`);
  }
  if (conteos.ocupada > 0) {
    partes.push(`${conteos.ocupada} en casa`);
  }
  if (conteos.fuera > 0) {
    partes.push(`${conteos.fuera} fuera de servicio`);
  }
  return partes.join(' · ');
}

function contarEstadosLista(ganchos: readonly GanchoTablero[]): ConteoEstadosTablero {
  const conteos: ConteoEstadosTablero = {
    libre: 0,
    ocupada: 0,
    llega: 0,
    sale: 0,
    fuera: 0
  };
  for (const gancho of ganchos) {
    conteos[gancho.estado] += 1;
  }
  return conteos;
}

/**
 * Agrupa las habitaciones activas por piso (`floor`) ordenadas numéricamente,
 * calcula el estado de cada gancho y construye el resumen de cada piso.
 */
export function agruparGanchosPorPiso(
  habitaciones: readonly RoomResponseI[],
  tablero: RespuestaTablero
): PisoTablero[] {
  const activas = habitaciones
    .filter((h) => h.status !== 'INACTIVE')
    .slice()
    .sort((a, b) => {
      const difPiso = compararTextoONumero(a.floor, b.floor);
      if (difPiso !== 0) {
        return difPiso;
      }
      return compararTextoONumero(a.number, b.number);
    });

  const grupos = new Map<string, GanchoTablero[]>();
  for (const hab of activas) {
    const clavePiso = String(hab.floor);
    const lista = grupos.get(clavePiso) ?? [];
    lista.push(calcularEstadoGancho(hab, tablero));
    grupos.set(clavePiso, lista);
  }

  const pisos: PisoTablero[] = [];
  for (const [piso, ganchos] of grupos.entries()) {
    const primero = ganchos[0]?.numero ?? '';
    const ultimo = ganchos[ganchos.length - 1]?.numero ?? '';
    const rango = primero && ultimo && primero !== ultimo ? `${primero}–${ultimo}` : primero;
    pisos.push({
      piso,
      etiquetaPiso: `Piso ${piso}`,
      rango,
      resumen: construirResumenPiso(ganchos),
      ganchos
    });
  }
  return pisos;
}

/**
 * Suma los conteos de estado de todos los pisos del tablero.
 */
export function contarEstadosTablero(pisos: readonly PisoTablero[]): ConteoEstadosTablero {
  const total: ConteoEstadosTablero = {
    libre: 0,
    ocupada: 0,
    llega: 0,
    sale: 0,
    fuera: 0
  };
  for (const piso of pisos) {
    const parcial = contarEstadosLista(piso.ganchos);
    total.libre += parcial.libre;
    total.ocupada += parcial.ocupada;
    total.llega += parcial.llega;
    total.sale += parcial.sale;
    total.fuera += parcial.fuera;
  }
  return total;
}

/**
 * Obtiene los tipos de habitación presentes para la leyenda de esmaltes.
 */
export function extraerTiposLeyenda(habitaciones: readonly RoomResponseI[]): TipoLeyendaTablero[] {
  const mapa = new Map<TipoLlavero, string>();
  for (const hab of habitaciones) {
    const nombre = hab.roomtype?.name?.trim();
    if (!nombre) {
      continue;
    }
    const tipo = tipoLlaveroDesdeNombre(nombre);
    if (!mapa.has(tipo)) {
      mapa.set(tipo, nombre);
    }
  }
  if (mapa.size === 0) {
    return [...TIPOS_POR_DEFECTO];
  }
  return Array.from(mapa.entries())
    .map(([tipo, nombre]) => ({ tipo, nombre }))
    .sort((a, b) => ORDEN_TIPOS[a.tipo] - ORDEN_TIPOS[b.tipo]);
}

/**
 * Extrae el mensaje de error devuelto por la API (`error.error.error`) con respaldo amigable.
 */
export function extraerMensajeErrorApi(err: unknown, respaldo: string): string {
  if (typeof err === 'object' && err !== null && 'error' in err) {
    const cuerpo = (err as { error?: unknown }).error;
    if (typeof cuerpo === 'object' && cuerpo !== null && 'error' in cuerpo) {
      const mensaje = (cuerpo as { error?: unknown }).error;
      if (typeof mensaje === 'string' && mensaje.trim()) {
        return mensaje.trim();
      }
    }
  }
  return respaldo;
}
