import { AlmacenDemo, clonarJson } from '../almacen';
import {
  ESTADOS_QUE_OCUPAN,
  TarifaPlano,
  TemporadaPlano,
  aFechaYmd,
  calcularMontos,
  cotizar,
  esFechaValidaYmd,
  nochesEntre,
  redondear,
  seSolapan,
} from '../dominio/reservas';
import {
  CatalogStatus,
  DemoReservationRow,
  DemoRoomRow,
  DemoRoomTypeRow,
  DemoUserRow,
  EstadoDemo,
  PeticionDemo,
  UsuarioSesionDemo,
} from '../tipos';

export class HttpDemoError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'HttpDemoError';
  }
}

export const noEncontrado = (que: string) => new HttpDemoError(404, `${que} no encontrado`);
export const conflicto = (mensaje: string) => new HttpDemoError(409, mensaje);
export const solicitudInvalida = (mensaje: string, fields?: Record<string, string>) =>
  new HttpDemoError(400, mensaje, fields);
export const noAutorizado = (mensaje: string) => new HttpDemoError(401, mensaje);
export const prohibido = (mensaje = 'No tienes permiso para acceder a este recurso') =>
  new HttpDemoError(403, mensaje);

export interface ContextoRutaDemo {
  almacen: AlmacenDemo;
  peticion: PeticionDemo;
  params: Record<string, string>;
  sesion: UsuarioSesionDemo | null;
  obtenerHoy?: () => string | Date;
}

export const PATRON_FECHA_YMD = /^\d{4}-\d{2}-\d{2}$/;
const PATRON_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function usuarioDe(ctx: ContextoRutaDemo): UsuarioSesionDemo {
  if (!ctx.sesion) {
    throw noAutorizado('Sesión requerida');
  }
  return ctx.sesion;
}

export function esAdmin(ctx: ContextoRutaDemo): boolean {
  return usuarioDe(ctx).roles.includes('admin');
}

export function hotelActivo(ctx: ContextoRutaDemo): number {
  const usuario = usuarioDe(ctx);
  const pedido = Number(ctx.peticion.query['hotel_id']);
  if (esAdmin(ctx) && Number.isInteger(pedido) && pedido > 0) {
    return pedido;
  }
  return usuario.hotel_id;
}

export function puedeVerHotel(ctx: ContextoRutaDemo, hotelId: number): boolean {
  return esAdmin(ctx) || usuarioDe(ctx).hotel_id === Number(hotelId);
}

/** Valida que un parámetro de ruta o valor sea entero positivo. */
export function leerIdParam(valor: unknown, campo = 'id', mensaje?: string): number {
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero <= 0) {
    throw solicitudInvalida(
      mensaje ?? 'Identificador inválido',
      mensaje ? undefined : { [campo]: 'Debe ser un entero positivo' },
    );
  }
  return numero;
}

export function asegurarObjeto(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw solicitudInvalida('Datos inválidos', { _: 'El cuerpo debe ser un objeto JSON' });
  }
  return body as Record<string, unknown>;
}

export class ValidadorCampos {
  readonly fields: Record<string, string> = {};

  agregarError(campo: string, mensaje: string): void {
    if (!this.fields[campo]) {
      this.fields[campo] = mensaje;
    }
  }

  lanzarSiHayErrores(mensaje = 'Datos inválidos'): void {
    if (Object.keys(this.fields).length > 0) {
      throw solicitudInvalida(mensaje, this.fields);
    }
  }
}

export function textoNoVacioQuery(valor: string | undefined): string | undefined {
  if (valor === undefined) return undefined;
  const trimmed = valor.trim();
  return trimmed === '' ? undefined : trimmed;
}

export function leerEstadoCatalogoQuery(
  valor: string | undefined,
  validador: ValidadorCampos,
  campo = 'status',
): CatalogStatus | undefined {
  const limpio = textoNoVacioQuery(valor);
  if (limpio === undefined) return undefined;
  if (limpio !== 'ACTIVE' && limpio !== 'INACTIVE') {
    validador.agregarError(campo, 'El estado debe ser ACTIVE o INACTIVE');
    return undefined;
  }
  return limpio;
}

export function leerIdOpcionalQuery(
  valor: string | undefined,
  validador: ValidadorCampos,
  campo: string,
  mensaje: string,
): number | undefined {
  const limpio = textoNoVacioQuery(valor);
  if (limpio === undefined) return undefined;
  const num = Number(limpio);
  if (!Number.isInteger(num) || num <= 0) {
    validador.agregarError(campo, mensaje);
    return undefined;
  }
  return num;
}

export function leerFechaYmdOpcionalQuery(
  valor: string | undefined,
  validador: ValidadorCampos,
  campo: string,
  mensaje = 'Fecha inválida (use formato YYYY-MM-DD)',
): string | undefined {
  const limpio = textoNoVacioQuery(valor);
  if (limpio === undefined) return undefined;
  if (!PATRON_FECHA_YMD.test(limpio) || !esFechaValidaYmd(limpio)) {
    validador.agregarError(campo, mensaje);
    return undefined;
  }
  return limpio;
}

export function leerFechaYmdRequerida(
  valor: unknown,
  validador: ValidadorCampos,
  campo: string,
): string {
  if (typeof valor !== 'string' || !PATRON_FECHA_YMD.test(valor) || !esFechaValidaYmd(valor)) {
    validador.agregarError(campo, 'Fecha inválida (use formato YYYY-MM-DD)');
    return '';
  }
  return valor;
}

export function leerFechaYmdOpcional(
  valor: unknown,
  validador: ValidadorCampos,
  campo: string,
): string | undefined {
  if (valor === undefined) return undefined;
  return leerFechaYmdRequerida(valor, validador, campo);
}

export function leerNumeroCoercionado(valor: unknown): number {
  if (typeof valor === 'number') return valor;
  if (typeof valor === 'string' && valor.trim() !== '') return Number(valor);
  return Number.NaN;
}

export function leerTextoRequerido(
  valor: unknown,
  validador: ValidadorCampos,
  campo: string,
  etiqueta: string,
): string {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    validador.agregarError(campo, `${etiqueta} es requerido`);
    return '';
  }
  return valor.trim();
}

export function leerTextoOpcionalNullable(
  valor: unknown,
  validador: ValidadorCampos,
  campo: string,
): string | null | undefined {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  if (typeof valor !== 'string') {
    validador.agregarError(campo, 'Debe ser texto');
    return undefined;
  }
  return valor.trim();
}

export function leerEmail(
  valor: unknown,
  validador: ValidadorCampos,
  campo = 'email',
): string {
  if (typeof valor !== 'string' || !PATRON_EMAIL.test(valor.trim())) {
    validador.agregarError(campo, 'Correo electrónico inválido');
    return '';
  }
  return valor.trim();
}

export function leerFechaHoraOpcional(
  valor: unknown,
  validador: ValidadorCampos,
  campo: string,
): string | undefined {
  if (valor === undefined) return undefined;
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    validador.agregarError(campo, 'Fecha u hora inválida');
    return undefined;
  }
  const ms = Date.parse(valor.trim());
  if (Number.isNaN(ms)) {
    validador.agregarError(campo, 'Fecha u hora inválida');
    return undefined;
  }
  return new Date(ms).toISOString();
}

export function construirFiltroFechaHora(
  from?: string,
  to?: string,
): { desdeMs?: number; hastaMs?: number } | undefined {
  if (!from && !to) return undefined;

  const parsearLimite = (valor: string, finDeDia: boolean): number => {
    if (PATRON_FECHA_YMD.test(valor)) {
      if (!esFechaValidaYmd(valor)) {
        throw solicitudInvalida('Rango de fechas inválido', {
          [finDeDia ? 'to' : 'from']: 'Fecha inválida',
        });
      }
      return Date.parse(`${valor}T${finDeDia ? '23:59:59.999' : '00:00:00.000'}Z`);
    }
    const ms = Date.parse(valor);
    if (Number.isNaN(ms)) {
      throw solicitudInvalida('Rango de fechas inválido', {
        [finDeDia ? 'to' : 'from']: 'Fecha inválida',
      });
    }
    return ms;
  };

  const desdeMs = from ? parsearLimite(from, false) : undefined;
  const hastaMs = to ? parsearLimite(to, true) : undefined;

  if (desdeMs !== undefined && hastaMs !== undefined && desdeMs > hastaMs) {
    throw solicitudInvalida('Rango de fechas inválido', {
      to: 'Debe ser mayor o igual a from',
    });
  }

  return { desdeMs, hastaMs };
}

export function cumpleFiltroFechaHora(
  valorIso: string,
  filtro?: { desdeMs?: number; hastaMs?: number },
): boolean {
  if (!filtro) return true;
  const ms = Date.parse(valorIso);
  if (Number.isNaN(ms)) return false;
  if (filtro.desdeMs !== undefined && ms < filtro.desdeMs) return false;
  if (filtro.hastaMs !== undefined && ms > filtro.hastaMs) return false;
  return true;
}

export function serializarUsuario(user: DemoUserRow, estado: EstadoDemo) {
  const hotel = estado.tables.hotels.find((h) => h.id === user.hotel_id) ?? null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    hotel_id: user.hotel_id,
    roles: [...user.roles],
    status: user.status,
    hotel: hotel ? { id: hotel.id, name: hotel.name } : null,
  };
}

export function serializarHabitacion(room: DemoRoomRow, estado: EstadoDemo) {
  const roomtype = estado.tables.room_types.find((rt) => rt.id === room.roomtype_id) ?? null;
  return {
    ...clonarJson(room),
    base_price: Number(room.base_price),
    roomtype: roomtype ? clonarJson(roomtype) : null,
  };
}

export function capacidadMaximaHabitacion(
  room: DemoRoomRow,
  roomtype?: DemoRoomTypeRow | null,
): number {
  return roomtype ? Math.min(room.capacity, roomtype.max_people) : room.capacity;
}

export function cargarTemporadasYTarifas(
  estado: EstadoDemo,
  hotelId: number,
  roomtypeId?: number,
): { temporadas: TemporadaPlano[]; tarifas: TarifaPlano[] } {
  const temporadas: TemporadaPlano[] = estado.tables.seasons
    .filter((s) => s.hotel_id === hotelId && s.status === 'ACTIVE')
    .map((s) => ({
      id: s.id,
      start_date: aFechaYmd(s.start_date),
      end_date: aFechaYmd(s.end_date),
      price_multiplier: Number(s.price_multiplier),
      status: s.status,
    }));

  if (temporadas.length === 0) {
    return { temporadas, tarifas: [] };
  }

  const seasonIds = new Set(temporadas.map((t) => t.id));
  const tarifas: TarifaPlano[] = estado.tables.rates
    .filter(
      (r) =>
        r.status === 'ACTIVE' &&
        seasonIds.has(r.season_id) &&
        (roomtypeId === undefined || r.roomtype_id === roomtypeId),
    )
    .map((r) => ({
      id: r.id,
      season_id: r.season_id,
      roomtype_id: r.roomtype_id,
      amount: Number(r.amount),
      currency: r.currency,
      status: r.status,
    }));

  return { temporadas, tarifas };
}

export function buscarConflictosReserva(
  estado: EstadoDemo,
  roomId: number,
  startDate: string,
  endDate: string,
  excludeId?: number,
) {
  return estado.tables.reservations
    .filter(
      (r) =>
        r.room_id === roomId &&
        (excludeId === undefined || r.id !== excludeId) &&
        (ESTADOS_QUE_OCUPAN as readonly string[]).includes(r.status) &&
        seSolapan({ start_date: r.start_date, end_date: r.end_date }, { start_date: startDate, end_date: endDate }),
    )
    .sort((a, b) => (a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : a.id - b.id))
    .map((r) => ({
      id: r.id,
      start_date: aFechaYmd(r.start_date),
      end_date: aFechaYmd(r.end_date),
      status: r.status,
    }));
}

export function cotizarReserva(
  estado: EstadoDemo,
  params: {
    roomId: number;
    startDate: string;
    endDate: string;
    guests: number;
    excludeId?: number;
    hotelIdPermitido?: number | null;
  },
) {
  const room = estado.tables.rooms.find((r) => r.id === params.roomId);
  if (
    !room ||
    (params.hotelIdPermitido !== undefined &&
      params.hotelIdPermitido !== null &&
      room.hotel_id !== params.hotelIdPermitido)
  ) {
    throw noEncontrado('Habitación');
  }

  const roomtype = estado.tables.room_types.find((rt) => rt.id === room.roomtype_id) ?? null;
  const capacidad = capacidadMaximaHabitacion(room, roomtype);
  if (params.guests > capacidad) {
    throw solicitudInvalida(
      `La capacidad máxima de la habitación es de ${capacidad} huéspedes`,
      { number_of_guests: `Máximo ${capacidad} huéspedes` },
    );
  }

  const conflicts = buscarConflictosReserva(
    estado,
    params.roomId,
    params.startDate,
    params.endDate,
    params.excludeId,
  );

  const { temporadas, tarifas } = cargarTemporadasYTarifas(
    estado,
    room.hotel_id,
    room.roomtype_id,
  );

  const resultado = cotizar(
    params.startDate,
    params.endDate,
    { basePrice: Number(room.base_price), roomtypeId: room.roomtype_id },
    temporadas,
    tarifas,
  );

  const primeraTarifaId = resultado.breakdown.find((n) => n.rate_id !== null)?.rate_id;
  const currency =
    (primeraTarifaId
      ? tarifas.find((t) => t.id === primeraTarifaId)?.currency
      : undefined) || 'COP';

  return {
    available: room.status === 'ACTIVE' && conflicts.length === 0,
    conflicts,
    nights: resultado.nights,
    breakdown: resultado.breakdown,
    room_amount: resultado.room_amount,
    currency,
  };
}

export function habitacionesDisponibles(
  estado: EstadoDemo,
  params: {
    hotelId: number;
    startDate: string;
    endDate: string;
    guests?: number;
  },
) {
  const rooms = estado.tables.rooms
    .filter((r) => r.hotel_id === params.hotelId && r.status === 'ACTIVE')
    .sort((a, b) => a.number - b.number);

  const candidatas = rooms.filter((room) => {
    if (params.guests === undefined) return true;
    const roomtype = estado.tables.room_types.find((rt) => rt.id === room.roomtype_id) ?? null;
    return params.guests <= capacidadMaximaHabitacion(room, roomtype);
  });

  if (candidatas.length === 0) return [];

  const idsOcupadas = new Set<number>();
  for (const r of estado.tables.reservations) {
    if (
      r.hotel_id === params.hotelId &&
      (ESTADOS_QUE_OCUPAN as readonly string[]).includes(r.status) &&
      seSolapan(
        { start_date: r.start_date, end_date: r.end_date },
        { start_date: params.startDate, end_date: params.endDate },
      )
    ) {
      idsOcupadas.add(r.room_id);
    }
  }

  const libres = candidatas.filter((room) => !idsOcupadas.has(room.id));
  if (libres.length === 0) return [];

  const { temporadas, tarifas } = cargarTemporadasYTarifas(estado, params.hotelId);

  return libres.map((room) => {
    const cotizacion = cotizar(
      params.startDate,
      params.endDate,
      { basePrice: Number(room.base_price), roomtypeId: room.roomtype_id },
      temporadas,
      tarifas,
    );
    return {
      room: serializarHabitacion(room, estado),
      nights: cotizacion.nights,
      room_amount: cotizacion.room_amount,
    };
  });
}

export function validarYCotizarEstancia(
  ctx: ContextoRutaDemo,
  params: {
    hotelIdEsperado?: number;
    clientId: number;
    roomId: number;
    startDate: string;
    endDate: string;
    guests: number;
    excludeId?: number;
    verificarClienteActivo?: boolean;
  },
) {
  const estado = ctx.almacen.obtenerEstado();
  const room = estado.tables.rooms.find((r) => r.id === params.roomId);

  if (!room || !puedeVerHotel(ctx, room.hotel_id)) {
    throw noEncontrado('Habitación');
  }
  if (params.hotelIdEsperado !== undefined && room.hotel_id !== params.hotelIdEsperado) {
    throw conflicto('La habitación no pertenece al hotel seleccionado');
  }
  if (room.status !== 'ACTIVE') {
    throw conflicto('La habitación no está disponible para reservar');
  }

  const client = estado.tables.clients.find((c) => c.id === params.clientId);
  if (!client || !puedeVerHotel(ctx, client.hotel_id)) {
    throw noEncontrado('Cliente');
  }
  if ((params.verificarClienteActivo ?? true) && client.status !== 'ACTIVE') {
    throw conflicto('El cliente no está activo');
  }
  if (client.hotel_id !== room.hotel_id) {
    throw conflicto('El cliente no pertenece al hotel de la habitación');
  }

  const roomtype = estado.tables.room_types.find((rt) => rt.id === room.roomtype_id) ?? null;
  const capacidad = capacidadMaximaHabitacion(room, roomtype);
  if (params.guests > capacidad) {
    throw solicitudInvalida(
      `La capacidad máxima de la habitación es de ${capacidad} huéspedes`,
      { number_of_guests: `Máximo ${capacidad} huéspedes` },
    );
  }

  const conflictos = buscarConflictosReserva(
    estado,
    params.roomId,
    params.startDate,
    params.endDate,
    params.excludeId,
  );
  if (conflictos.length > 0) {
    throw conflicto('La habitación no está disponible en las fechas seleccionadas');
  }

  const { temporadas, tarifas } = cargarTemporadasYTarifas(
    estado,
    room.hotel_id,
    room.roomtype_id,
  );
  const cotizacion = cotizar(
    params.startDate,
    params.endDate,
    { basePrice: Number(room.base_price), roomtypeId: room.roomtype_id },
    temporadas,
    tarifas,
  );

  return {
    hotelId: room.hotel_id,
    room_amount: cotizacion.room_amount,
    rate_id: cotizacion.breakdown[0]?.rate_id ?? null,
  };
}

export function obtenerReservaAutorizada(
  ctx: ContextoRutaDemo,
  id: number,
): DemoReservationRow {
  const estado = ctx.almacen.obtenerEstado();
  const reserva = estado.tables.reservations.find((r) => r.id === id);
  if (!reserva || !puedeVerHotel(ctx, reserva.hotel_id)) {
    throw noEncontrado('Reserva');
  }
  return reserva;
}

export function calcularMontosDeReserva(
  reserva: DemoReservationRow,
  estado: EstadoDemo,
) {
  const items = estado.tables.reservation_services.filter(
    (item) => item.reservation_id === reserva.id && item.status === 'ACTIVE',
  );
  const pagos = estado.tables.payments.filter((p) => p.reservation_id === reserva.id);
  return calcularMontos(Number(reserva.room_amount), items, pagos);
}

export function serializarReserva(
  reserva: DemoReservationRow,
  estado: EstadoDemo,
  opciones: { detalle?: boolean } = {},
) {
  const incluirDetalle = opciones.detalle ?? true;
  const startDate = reserva.start_date ? aFechaYmd(reserva.start_date) : '';
  const endDate = reserva.end_date ? aFechaYmd(reserva.end_date) : '';
  const nights = startDate && endDate ? nochesEntre(startDate, endDate).length : 0;
  const roomAmount = Number(reserva.room_amount ?? 0);

  const client = estado.tables.clients.find((c) => c.id === reserva.client_id) ?? null;
  const room = estado.tables.rooms.find((r) => r.id === reserva.room_id) ?? null;
  const activeServices = estado.tables.reservation_services
    .filter((item) => item.reservation_id === reserva.id && item.status === 'ACTIVE')
    .sort((a, b) => a.id - b.id)
    .map((item) => {
      const service = estado.tables.services.find((s) => s.id === item.service_id) ?? null;
      return {
        id: item.id,
        quantity: Number(item.quantity),
        unit_price: Number(item.unit_price),
        reservation_id: item.reservation_id,
        service_id: item.service_id,
        status: item.status,
        service: service ? { ...clonarJson(service), price: Number(service.price) } : null,
      };
    });

  const payments = estado.tables.payments
    .filter((p) => p.reservation_id === reserva.id)
    .map((p) => ({
      ...clonarJson(p),
      amount: Number(p.amount),
    }));

  const montos = calcularMontos(roomAmount, activeServices, payments);

  const resultado: Record<string, unknown> = {
    id: reserva.id,
    reservation_date: reserva.reservation_date ?? null,
    start_date: startDate,
    end_date: endDate,
    checkin_date: reserva.checkin_date ?? null,
    checkout_date: reserva.checkout_date ?? null,
    number_of_guests: reserva.number_of_guests,
    room_amount: redondear(roomAmount),
    notes: reserva.notes ?? null,
    client_id: reserva.client_id,
    room_id: reserva.room_id,
    rate_id: reserva.rate_id ?? null,
    hotel_id: reserva.hotel_id,
    status: reserva.status,
    nights,
    ...montos,
    client: client ? clonarJson(client) : null,
    room: room ? serializarHabitacion(room, estado) : null,
  };

  if (incluirDetalle) {
    const checkin = estado.tables.checkins.find((c) => c.reservation_id === reserva.id) ?? null;
    const checkout = estado.tables.checkouts.find((c) => c.reservation_id === reserva.id) ?? null;
    resultado['services'] = activeServices;
    resultado['payments'] = payments;
    resultado['checkin'] = checkin ? clonarJson(checkin) : null;
    resultado['checkout'] = checkout ? clonarJson(checkout) : null;
  }

  return resultado;
}
