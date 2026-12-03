import { clonarJson } from '../almacen';
import { buscarSolape } from '../dominio/catalogo';
import { CatalogStatus, DemoSeasonRow, RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  asegurarObjeto,
  conflicto,
  esAdmin,
  hotelActivo,
  leerEstadoCatalogoQuery,
  leerFechaYmdOpcional,
  leerFechaYmdOpcionalQuery,
  leerFechaYmdRequerida,
  leerIdOpcionalQuery,
  leerIdParam,
  leerNumeroCoercionado,
  leerTextoRequerido,
  noEncontrado,
  puedeVerHotel,
  solicitudInvalida,
} from './comun';

function leerMultiplicador(
  valor: unknown,
  validador: ValidadorCampos,
): number {
  const num = leerNumeroCoercionado(valor);
  if (!Number.isFinite(num)) {
    validador.agregarError('price_multiplier', 'El multiplicador de precio debe ser un número');
    return 1;
  }
  if (num <= 0) {
    validador.agregarError('price_multiplier', 'El multiplicador de precio debe ser mayor a 0');
    return 1;
  }
  return num;
}

function leerEstadoCatalogoBody(
  valor: unknown,
  validador: ValidadorCampos,
): CatalogStatus | undefined {
  if (valor === undefined) return undefined;
  if (valor !== 'ACTIVE' && valor !== 'INACTIVE') {
    validador.agregarError('status', 'El estado debe ser ACTIVE o INACTIVE');
    return undefined;
  }
  return valor;
}

export function getAllSeasons(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const status = leerEstadoCatalogoQuery(ctx.peticion.query['status'], validador) ?? 'ACTIVE';
  leerIdOpcionalQuery(ctx.peticion.query['hotel_id'], validador, 'hotel_id', 'El hotel es inválido');
  const from = leerFechaYmdOpcionalQuery(ctx.peticion.query['from'], validador, 'from');
  const to = leerFechaYmdOpcionalQuery(ctx.peticion.query['to'], validador, 'to');
  if (from && to && to < from) {
    validador.agregarError('to', "La fecha 'to' debe ser mayor o igual a 'from'");
  }
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const hotelId = hotelActivo(ctx);

  const seasons = estado.tables.seasons
    .filter((s) => {
      if (s.hotel_id !== hotelId || s.status !== status) return false;
      if (from && s.end_date < from) return false;
      if (to && s.start_date > to) return false;
      return true;
    })
    .sort((a, b) => (a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : a.id - b.id))
    .map((s) => clonarJson(s));

  return { status: 200, body: seasons };
}

export function getSeasonById(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const season = estado.tables.seasons.find((s) => s.id === id);
  if (!season || !puedeVerHotel(ctx, season.hotel_id)) {
    throw noEncontrado('Temporada');
  }
  return { status: 200, body: clonarJson(season) };
}

export function createSeason(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const name = leerTextoRequerido(body['name'], validador, 'name', 'El nombre');
  const startDate = leerFechaYmdRequerida(body['start_date'], validador, 'start_date');
  const endDate = leerFechaYmdRequerida(body['end_date'], validador, 'end_date');
  if (startDate && endDate && endDate < startDate) {
    validador.agregarError(
      'end_date',
      'La fecha de fin debe ser mayor o igual a la fecha de inicio',
    );
  }
  const priceMultiplier = leerMultiplicador(body['price_multiplier'], validador);

  let hotelIdBody: number | undefined;
  if (body['hotel_id'] !== undefined) {
    const num = leerNumeroCoercionado(body['hotel_id']);
    if (!Number.isInteger(num) || num <= 0) {
      validador.agregarError('hotel_id', 'El hotel es inválido');
    } else {
      hotelIdBody = num;
    }
  }
  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const hotelId = esAdmin(ctx) && hotelIdBody !== undefined ? hotelIdBody : hotelActivo(ctx);

  const hotel = estado.tables.hotels.find((h) => h.id === hotelId);
  if (!hotel) {
    throw noEncontrado('Hotel');
  }

  const estadoFinal = status ?? 'ACTIVE';
  if (estadoFinal === 'ACTIVE') {
    const existentes = estado.tables.seasons.filter(
      (s) => s.hotel_id === hotelId && s.status === 'ACTIVE',
    );
    const solape = buscarSolape({ start_date: startDate, end_date: endDate }, existentes);
    if (solape) {
      throw conflicto(
        `La temporada se solapa con "${solape.name}" (${solape.start_date} a ${solape.end_date})`,
      );
    }
  }

  const nueva: DemoSeasonRow = {
    id: ctx.almacen.siguienteId('seasons'),
    name,
    start_date: startDate,
    end_date: endDate,
    price_multiplier: priceMultiplier,
    hotel_id: hotelId,
    status: estadoFinal,
  };
  estado.tables.seasons.push(nueva);
  ctx.almacen.guardar();

  return { status: 201, body: clonarJson(nueva) };
}

export function updateSeason(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const name =
    body['name'] !== undefined
      ? leerTextoRequerido(body['name'], validador, 'name', 'El nombre')
      : undefined;
  const startDateBody = leerFechaYmdOpcional(body['start_date'], validador, 'start_date');
  const endDateBody = leerFechaYmdOpcional(body['end_date'], validador, 'end_date');
  if (startDateBody && endDateBody && endDateBody < startDateBody) {
    validador.agregarError(
      'end_date',
      'La fecha de fin debe ser mayor o igual a la fecha de inicio',
    );
  }
  const priceMultiplier =
    body['price_multiplier'] !== undefined
      ? leerMultiplicador(body['price_multiplier'], validador)
      : undefined;

  let hotelIdBody: number | undefined;
  if (body['hotel_id'] !== undefined) {
    const num = leerNumeroCoercionado(body['hotel_id']);
    if (!Number.isInteger(num) || num <= 0) {
      validador.agregarError('hotel_id', 'El hotel es inválido');
    } else {
      hotelIdBody = num;
    }
  }
  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const season = estado.tables.seasons.find((s) => s.id === id);
  if (!season || !puedeVerHotel(ctx, season.hotel_id)) {
    throw noEncontrado('Temporada');
  }

  const hotelId = esAdmin(ctx) && hotelIdBody !== undefined ? hotelIdBody : season.hotel_id;
  if (hotelId !== season.hotel_id) {
    const hotel = estado.tables.hotels.find((h) => h.id === hotelId);
    if (!hotel) {
      throw noEncontrado('Hotel');
    }
  }

  const startDate = startDateBody ?? season.start_date;
  const endDate = endDateBody ?? season.end_date;
  if (endDate < startDate) {
    throw solicitudInvalida('Datos inválidos', {
      end_date: 'La fecha de fin debe ser mayor o igual a la fecha de inicio',
    });
  }

  const estadoFinal = status ?? season.status;
  if (estadoFinal === 'ACTIVE') {
    const existentes = estado.tables.seasons.filter(
      (s) => s.hotel_id === hotelId && s.status === 'ACTIVE',
    );
    const solape = buscarSolape(
      { start_date: startDate, end_date: endDate },
      existentes,
      season.id,
    );
    if (solape) {
      throw conflicto(
        `La temporada se solapa con "${solape.name}" (${solape.start_date} a ${solape.end_date})`,
      );
    }
  }

  if (name !== undefined) season.name = name;
  season.start_date = startDate;
  season.end_date = endDate;
  if (priceMultiplier !== undefined) season.price_multiplier = priceMultiplier;
  if (status !== undefined) season.status = status;
  season.hotel_id = hotelId;

  ctx.almacen.guardar();
  return { status: 200, body: clonarJson(season) };
}

export function deleteSeason(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const season = estado.tables.seasons.find((s) => s.id === id);
  if (!season || !puedeVerHotel(ctx, season.hotel_id)) {
    throw noEncontrado('Temporada');
  }

  season.status = 'INACTIVE';
  ctx.almacen.guardar();
  return { status: 204, body: null };
}
