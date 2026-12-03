import semillaJson from '../../demo/semilla.json';
import { formatDateOnly } from '../utils/fecha';
import { ROLES } from './dominio/permisos';
import { esFechaValidaYmd, parsearFechaUtcMs } from './dominio/reservas';
import {
  DemoTablas,
  EstadoDemo,
  NombreTablaDemo,
  SemillaDemo,
} from './tipos';

export const CLAVE_ALMACEN_DEMO = 'posada-demo-v1';

const CLAVES_SESION_AUTH = [
  'auth_access_token',
  'auth_refresh_token',
  'auth_user',
  'current_hotel',
] as const;

const UN_DIA_MS = 24 * 60 * 60 * 1000;
const PATRON_FECHA_YMD = /^\d{4}-\d{2}-\d{2}$/;
const PATRON_FECHA_ISO =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const CAMPOS_TEXTO_NO_FECHA = new Set([
  'name',
  'description',
  'notes',
  'document',
  'phone',
  'email',
  'username',
  'reference',
  'address',
  'city',
  'country',
  'first_name',
  'last_name',
  'nationality',
  'category',
  'currency',
  'status',
  'method',
  'role',
  'roles',
  'avatar',
  'password',
  'observation',
]);

export const TABLAS_DEMO: readonly NombreTablaDemo[] = [
  'hotels',
  'room_types',
  'rooms',
  'seasons',
  'rates',
  'services',
  'clients',
  'users',
  'reservations',
  'reservation_services',
  'payments',
  'checkins',
  'checkouts',
];

export interface StorageDemo {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
  removeItem(clave: string): void;
}

export interface OpcionesAlmacenDemo {
  semilla?: SemillaDemo;
  storage?: StorageDemo | null;
  clave?: string;
  obtenerHoy?: () => string | Date;
}

/** Clona profundamente estructuras JSON planas sin compartir referencias mutables. */
export function clonarJson<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T;
}

function resolverStoragePorDefecto(): StorageDemo | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function desplazarCadenaFecha(valor: string, deltaDias: number): string {
  if (deltaDias === 0) return valor;

  if (PATRON_FECHA_YMD.test(valor) && esFechaValidaYmd(valor)) {
    const ms = parsearFechaUtcMs(valor);
    if (ms === null) return valor;
    return new Date(ms + deltaDias * UN_DIA_MS).toISOString().slice(0, 10);
  }

  if (PATRON_FECHA_ISO.test(valor)) {
    const ms = Date.parse(valor);
    if (Number.isNaN(ms)) return valor;
    return new Date(ms + deltaDias * UN_DIA_MS).toISOString();
  }

  return valor;
}

function desplazarEnValor(valor: unknown, deltaDias: number, nombreCampo?: string): unknown {
  if (valor === null || valor === undefined) return valor;

  if (typeof valor === 'string') {
    if (nombreCampo && CAMPOS_TEXTO_NO_FECHA.has(nombreCampo)) {
      return valor;
    }
    return desplazarCadenaFecha(valor, deltaDias);
  }

  if (Array.isArray(valor)) {
    return valor.map((item) => desplazarEnValor(item, deltaDias));
  }

  if (typeof valor === 'object') {
    const origen = valor as Record<string, unknown>;
    const destino: Record<string, unknown> = {};
    for (const [clave, campo] of Object.entries(origen)) {
      destino[clave] = desplazarEnValor(campo, deltaDias, clave);
    }
    return destino;
  }

  return valor;
}

/** Calcula los días entre dos fechas YYYY-MM-DD (positivo si destino > origen). */
export function calcularDeltaDias(desdeYmd: string, hastaYmd: string): number {
  const desdeMs = parsearFechaUtcMs(desdeYmd);
  const hastaMs = parsearFechaUtcMs(hastaYmd);
  if (desdeMs === null || hastaMs === null) {
    return 0;
  }
  return Math.round((hastaMs - desdeMs) / UN_DIA_MS);
}

/** Devuelve una copia de la semilla con todas sus fechas desplazadas para que `reference_date` sea `fechaHoy`. */
export function desplazarSemilla(
  semilla: SemillaDemo,
  fechaHoy: string | Date = new Date(),
): SemillaDemo {
  const hoyYmd = formatDateOnly(fechaHoy);
  const deltaDias = calcularDeltaDias(semilla.reference_date, hoyYmd);
  const tablasDesplazadas = desplazarEnValor(
    clonarJson(semilla.tables),
    deltaDias,
  ) as DemoTablas;

  return {
    version: semilla.version,
    reference_date: hoyYmd,
    credentials: clonarJson(semilla.credentials),
    tables: tablasDesplazadas,
  };
}

function calcularNextIds(tables: DemoTablas): Record<NombreTablaDemo, number> {
  const nextIds = {} as Record<NombreTablaDemo, number>;
  for (const tabla of TABLAS_DEMO) {
    const filas = tables[tabla] as Array<{ id?: unknown }>;
    let maxId = 0;
    for (const fila of filas) {
      if (typeof fila.id === 'number' && Number.isInteger(fila.id) && fila.id > maxId) {
        maxId = fila.id;
      }
    }
    nextIds[tabla] = maxId + 1;
  }
  return nextIds;
}

/** Construye un estado inicial de demo a partir de la semilla desplazada al día actual. */
export function construirEstadoInicial(
  semilla: SemillaDemo,
  fechaHoy: string | Date = new Date(),
): EstadoDemo {
  const desplazada = desplazarSemilla(semilla, fechaHoy);
  return {
    version: desplazada.version,
    reference_date: desplazada.reference_date,
    credentials: desplazada.credentials,
    roles: ROLES.map((name, index) => ({
      id: index + 1,
      name,
      is_active: 'ACTIVE',
    })),
    refresh_tokens: [],
    next_ids: calcularNextIds(desplazada.tables),
    tables: desplazada.tables,
  };
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function esEstadoDemoValido(valor: unknown, versionEsperada: number): valor is EstadoDemo {
  if (!esObjeto(valor)) return false;
  if (valor['version'] !== versionEsperada) return false;
  if (typeof valor['reference_date'] !== 'string') return false;
  if (!Array.isArray(valor['credentials'])) return false;
  if (!Array.isArray(valor['roles'])) return false;
  if (!Array.isArray(valor['refresh_tokens'])) return false;

  const nextIds = valor['next_ids'];
  const tables = valor['tables'];
  if (!esObjeto(nextIds) || !esObjeto(tables)) return false;

  for (const tabla of TABLAS_DEMO) {
    const siguiente = nextIds[tabla];
    if (typeof siguiente !== 'number' || !Number.isInteger(siguiente) || siguiente < 1) {
      return false;
    }
    if (!Array.isArray(tables[tabla])) {
      return false;
    }
  }

  return true;
}

/** Borra del almacenamiento las claves de sesión usadas por `AuthService`. */
export function limpiarSesionAuthEnStorage(storage: StorageDemo | null = resolverStoragePorDefecto()): void {
  if (!storage) return;
  for (const clave of CLAVES_SESION_AUTH) {
    try {
      storage.removeItem(clave);
    } catch {
      // Ignora fallos de almacenamiento restringido para no interrumpir el reinicio
    }
  }
}

/**
 * Almacén en memoria + `localStorage` para el modo demo.
 * Recarga automáticamente la semilla cuando el almacenamiento falla o contiene datos corruptos.
 */
export class AlmacenDemo {
  private readonly semilla: SemillaDemo;
  private readonly storage: StorageDemo | null;
  private readonly clave: string;
  private readonly obtenerHoy: () => string | Date;
  private estado: EstadoDemo | null = null;

  constructor(opciones: OpcionesAlmacenDemo = {}) {
    this.semilla = opciones.semilla ?? (semillaJson as SemillaDemo);
    this.storage =
      opciones.storage !== undefined ? opciones.storage : resolverStoragePorDefecto();
    this.clave = opciones.clave ?? CLAVE_ALMACEN_DEMO;
    this.obtenerHoy = opciones.obtenerHoy ?? (() => new Date());
  }

  /** Devuelve el estado vigente, cargándolo desde `localStorage` o la semilla si falta o está dañado. */
  obtenerEstado(): EstadoDemo {
    if (this.estado) {
      return this.estado;
    }

    const desdeStorage = this.leerDesdeStorage();
    if (desdeStorage) {
      this.estado = desdeStorage;
      return this.estado;
    }

    this.estado = construirEstadoInicial(this.semilla, this.obtenerHoy());
    this.persistirEnStorage(this.estado);
    return this.estado;
  }

  /** Guarda los cambios actuales en `localStorage` sin lanzar errores si el navegador bloquea el acceso. */
  guardar(): void {
    if (!this.estado) return;
    this.persistirEnStorage(this.estado);
  }

  /** Genera y avanza el identificador autoincremental de una tabla. */
  siguienteId(tabla: NombreTablaDemo): number {
    const estado = this.obtenerEstado();
    const id = estado.next_ids[tabla];
    estado.next_ids[tabla] = id + 1;
    return id;
  }

  /** Borra la copia persistida y vuelve a cargar la semilla desplazada al día de hoy. */
  reiniciar(): EstadoDemo {
    this.eliminarDeStorage();
    this.estado = construirEstadoInicial(this.semilla, this.obtenerHoy());
    this.persistirEnStorage(this.estado);
    return this.estado;
  }

  private leerDesdeStorage(): EstadoDemo | null {
    if (!this.storage) return null;
    try {
      const crudo = this.storage.getItem(this.clave);
      if (!crudo) return null;
      const parseado = JSON.parse(crudo) as unknown;
      if (!esEstadoDemoValido(parseado, this.semilla.version)) {
        return null;
      }
      return parseado;
    } catch {
      return null;
    }
  }

  private persistirEnStorage(estado: EstadoDemo): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.clave, JSON.stringify(estado));
    } catch {
      // Mantiene el estado en memoria si localStorage está deshabilitado o lleno
    }
  }

  private eliminarDeStorage(): void {
    if (!this.storage) return;
    try {
      this.storage.removeItem(this.clave);
    } catch {
      // Ignora fallos de almacenamiento restringido
    }
  }
}

let almacenSingleton: AlmacenDemo | null = null;

/** Devuelve la instancia compartida del almacén de la demo en el navegador. */
export function obtenerAlmacenDemo(): AlmacenDemo {
  if (!almacenSingleton) {
    almacenSingleton = new AlmacenDemo();
  }
  return almacenSingleton;
}
