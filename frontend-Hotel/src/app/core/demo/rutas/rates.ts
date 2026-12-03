import { clonarJson } from '../almacen';
import { CatalogStatus, DemoRateRow, EstadoDemo, RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  asegurarObjeto,
  conflicto,
  hotelActivo,
  leerEstadoCatalogoQuery,
  leerIdOpcionalQuery,
  leerIdParam,
  leerNumeroCoercionado,
  leerTextoOpcionalNullable,
  noEncontrado,
  puedeVerHotel,
} from './comun';

function serializarRate(rate: DemoRateRow, estado: EstadoDemo) {
  const season = estado.tables.seasons.find((s) => s.id === rate.season_id) ?? null;
  const roomtype = estado.tables.room_types.find((rt) => rt.id === rate.roomtype_id) ?? null;
  return {
    ...clonarJson(rate),
    amount: Number(rate.amount),
    season: season ? clonarJson(season) : null,
    roomtype: roomtype ? clonarJson(roomtype) : null,
  };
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

export function getAllRates(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const status = leerEstadoCatalogoQuery(ctx.peticion.query['status'], validador) ?? 'ACTIVE';
  leerIdOpcionalQuery(ctx.peticion.query['hotel_id'], validador, 'hotel_id', 'El hotel es inválido');
  const seasonId = leerIdOpcionalQuery(
    ctx.peticion.query['season_id'],
    validador,
    'season_id',
    'La temporada es inválida',
  );
  const roomtypeId = leerIdOpcionalQuery(
    ctx.peticion.query['roomtype_id'],
    validador,
    'roomtype_id',
    'El tipo de habitación es inválido',
  );
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const hotelId = hotelActivo(ctx);
  const seasonIdsDelHotel = new Set(
    estado.tables.seasons.filter((s) => s.hotel_id === hotelId).map((s) => s.id),
  );

  const rates = estado.tables.rates
    .filter(
      (r) =>
        r.status === status &&
        seasonIdsDelHotel.has(r.season_id) &&
        (seasonId === undefined || r.season_id === seasonId) &&
        (roomtypeId === undefined || r.roomtype_id === roomtypeId),
    )
    .sort((a, b) => a.id - b.id)
    .map((r) => serializarRate(r, estado));

  return { status: 200, body: rates };
}

export function getRateById(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const rate = estado.tables.rates.find((r) => r.id === id);
  const season = rate
    ? estado.tables.seasons.find((s) => s.id === rate.season_id) ?? null
    : null;

  if (!rate || !season || !puedeVerHotel(ctx, season.hotel_id)) {
    throw noEncontrado('Tarifa');
  }
  return { status: 200, body: serializarRate(rate, estado) };
}

export function createRate(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const amount = leerNumeroCoercionado(body['amount']);
  if (!Number.isFinite(amount)) {
    validador.agregarError('amount', 'El monto debe ser un número');
  } else if (amount < 0) {
    validador.agregarError('amount', 'El monto no puede ser negativo');
  }

  let currency = 'COP';
  if (body['currency'] !== undefined) {
    if (typeof body['currency'] !== 'string') {
      validador.agregarError('currency', 'La moneda debe ser texto');
    } else {
      const trimmed = body['currency'].trim();
      if (trimmed.length === 0) {
        validador.agregarError('currency', 'La moneda no puede estar vacía');
      } else if (trimmed.length > 10) {
        validador.agregarError('currency', 'La moneda es demasiado larga');
      } else {
        currency = trimmed;
      }
    }
  }

  const description = leerTextoOpcionalNullable(body['description'], validador, 'description');

  let refundable = false;
  if (body['refundable'] !== undefined) {
    if (typeof body['refundable'] !== 'boolean') {
      validador.agregarError('refundable', 'refundable debe ser booleano');
    } else {
      refundable = body['refundable'];
    }
  }

  const seasonId = leerNumeroCoercionado(body['season_id']);
  if (!Number.isInteger(seasonId) || seasonId <= 0) {
    validador.agregarError('season_id', 'La temporada es inválida');
  }

  const roomtypeId = leerNumeroCoercionado(body['roomtype_id']);
  if (!Number.isInteger(roomtypeId) || roomtypeId <= 0) {
    validador.agregarError('roomtype_id', 'El tipo de habitación es inválido');
  }

  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const season = estado.tables.seasons.find((s) => s.id === seasonId);
  if (!season || !puedeVerHotel(ctx, season.hotel_id)) {
    throw noEncontrado('Temporada');
  }

  const roomType = estado.tables.room_types.find((rt) => rt.id === roomtypeId);
  if (!roomType) {
    throw noEncontrado('Tipo de habitación');
  }

  const estadoFinal = status ?? 'ACTIVE';
  if (estadoFinal === 'ACTIVE') {
    const existente = estado.tables.rates.find(
      (r) =>
        r.season_id === seasonId &&
        r.roomtype_id === roomtypeId &&
        r.status === 'ACTIVE',
    );
    if (existente) {
      throw conflicto('Ya existe una tarifa activa para esta temporada y tipo de habitación');
    }
  }

  const nueva: DemoRateRow = {
    id: ctx.almacen.siguienteId('rates'),
    amount,
    currency,
    description: description ?? null,
    refundable,
    season_id: seasonId,
    roomtype_id: roomtypeId,
    status: estadoFinal,
  };
  estado.tables.rates.push(nueva);
  ctx.almacen.guardar();

  return { status: 201, body: serializarRate(nueva, estado) };
}

export function updateRate(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  let amount: number | undefined;
  if (body['amount'] !== undefined) {
    amount = leerNumeroCoercionado(body['amount']);
    if (!Number.isFinite(amount)) {
      validador.agregarError('amount', 'El monto debe ser un número');
    } else if (amount < 0) {
      validador.agregarError('amount', 'El monto no puede ser negativo');
    }
  }

  let currency: string | undefined;
  if (body['currency'] !== undefined) {
    if (typeof body['currency'] !== 'string') {
      validador.agregarError('currency', 'La moneda debe ser texto');
    } else {
      const trimmed = body['currency'].trim();
      if (trimmed.length === 0) {
        validador.agregarError('currency', 'La moneda no puede estar vacía');
      } else if (trimmed.length > 10) {
        validador.agregarError('currency', 'La moneda es demasiado larga');
      } else {
        currency = trimmed;
      }
    }
  }

  const description = leerTextoOpcionalNullable(body['description'], validador, 'description');

  let refundable: boolean | undefined;
  if (body['refundable'] !== undefined) {
    if (typeof body['refundable'] !== 'boolean') {
      validador.agregarError('refundable', 'refundable debe ser booleano');
    } else {
      refundable = body['refundable'];
    }
  }

  let seasonIdBody: number | undefined;
  if (body['season_id'] !== undefined) {
    const num = leerNumeroCoercionado(body['season_id']);
    if (!Number.isInteger(num) || num <= 0) {
      validador.agregarError('season_id', 'La temporada es inválida');
    } else {
      seasonIdBody = num;
    }
  }

  let roomtypeIdBody: number | undefined;
  if (body['roomtype_id'] !== undefined) {
    const num = leerNumeroCoercionado(body['roomtype_id']);
    if (!Number.isInteger(num) || num <= 0) {
      validador.agregarError('roomtype_id', 'El tipo de habitación es inválido');
    } else {
      roomtypeIdBody = num;
    }
  }

  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const rate = estado.tables.rates.find((r) => r.id === id);
  const seasonActual = rate
    ? estado.tables.seasons.find((s) => s.id === rate.season_id) ?? null
    : null;

  if (!rate || !seasonActual || !puedeVerHotel(ctx, seasonActual.hotel_id)) {
    throw noEncontrado('Tarifa');
  }

  const seasonId = seasonIdBody ?? rate.season_id;
  if (seasonId !== rate.season_id) {
    const nuevaSeason = estado.tables.seasons.find((s) => s.id === seasonId);
    if (!nuevaSeason || !puedeVerHotel(ctx, nuevaSeason.hotel_id)) {
      throw noEncontrado('Temporada');
    }
  }

  const roomtypeId = roomtypeIdBody ?? rate.roomtype_id;
  if (roomtypeId !== rate.roomtype_id) {
    const roomType = estado.tables.room_types.find((rt) => rt.id === roomtypeId);
    if (!roomType) {
      throw noEncontrado('Tipo de habitación');
    }
  }

  const estadoFinal = status ?? rate.status;
  if (estadoFinal === 'ACTIVE') {
    const existente = estado.tables.rates.find(
      (r) =>
        r.season_id === seasonId &&
        r.roomtype_id === roomtypeId &&
        r.status === 'ACTIVE' &&
        r.id !== rate.id,
    );
    if (existente) {
      throw conflicto('Ya existe una tarifa activa para esta temporada y tipo de habitación');
    }
  }

  if (amount !== undefined) rate.amount = amount;
  if (currency !== undefined) rate.currency = currency;
  if (description !== undefined) rate.description = description;
  if (refundable !== undefined) rate.refundable = refundable;
  rate.season_id = seasonId;
  rate.roomtype_id = roomtypeId;
  rate.status = estadoFinal;

  ctx.almacen.guardar();
  return { status: 200, body: serializarRate(rate, estado) };
}

export function deleteRate(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const rate = estado.tables.rates.find((r) => r.id === id);
  const season = rate
    ? estado.tables.seasons.find((s) => s.id === rate.season_id) ?? null
    : null;

  if (!rate || !season || !puedeVerHotel(ctx, season.hotel_id)) {
    throw noEncontrado('Tarifa');
  }

  rate.status = 'INACTIVE';
  ctx.almacen.guardar();
  return { status: 204, body: null };
}
