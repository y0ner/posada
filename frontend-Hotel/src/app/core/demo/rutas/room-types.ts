import { clonarJson } from '../almacen';
import { CatalogStatus, DemoRoomTypeRow, RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  asegurarObjeto,
  leerEstadoCatalogoQuery,
  leerIdParam,
  leerNumeroCoercionado,
  leerTextoOpcionalNullable,
  leerTextoRequerido,
  noEncontrado,
} from './comun';

function leerMaxPeople(
  valor: unknown,
  validador: ValidadorCampos,
): number {
  const num = leerNumeroCoercionado(valor);
  if (Number.isNaN(num)) {
    validador.agregarError('max_people', 'La capacidad máxima debe ser un número');
    return 1;
  }
  if (!Number.isInteger(num)) {
    validador.agregarError('max_people', 'La capacidad máxima debe ser un entero');
    return 1;
  }
  if (num < 1) {
    validador.agregarError('max_people', 'La capacidad máxima debe ser al menos 1');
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

export function getAllRoomTypes(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const status = leerEstadoCatalogoQuery(ctx.peticion.query['status'], validador) ?? 'ACTIVE';
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const roomTypes = estado.tables.room_types
    .filter((rt) => rt.status === status)
    .sort((a, b) => a.id - b.id)
    .map((rt) => clonarJson(rt));

  return { status: 200, body: roomTypes };
}

export function getRoomTypeById(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const roomType = estado.tables.room_types.find((rt) => rt.id === id);
  if (!roomType) {
    throw noEncontrado('Tipo de habitación');
  }
  return { status: 200, body: clonarJson(roomType) };
}

export function createRoomType(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const name = leerTextoRequerido(body['name'], validador, 'name', 'El nombre');
  const description = leerTextoOpcionalNullable(body['description'], validador, 'description');
  const maxPeople = leerMaxPeople(body['max_people'], validador);

  let includesBreakfast = false;
  if (body['includes_breakfast'] !== undefined) {
    if (typeof body['includes_breakfast'] !== 'boolean') {
      validador.agregarError('includes_breakfast', 'includes_breakfast debe ser booleano');
    } else {
      includesBreakfast = body['includes_breakfast'];
    }
  }
  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const nuevo: DemoRoomTypeRow = {
    id: ctx.almacen.siguienteId('room_types'),
    name,
    description: description ?? null,
    max_people: maxPeople,
    includes_breakfast: includesBreakfast,
    status: status ?? 'ACTIVE',
  };
  estado.tables.room_types.push(nuevo);
  ctx.almacen.guardar();

  return { status: 201, body: clonarJson(nuevo) };
}

export function updateRoomType(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const name =
    body['name'] !== undefined
      ? leerTextoRequerido(body['name'], validador, 'name', 'El nombre')
      : undefined;
  const description = leerTextoOpcionalNullable(body['description'], validador, 'description');
  const maxPeople =
    body['max_people'] !== undefined ? leerMaxPeople(body['max_people'], validador) : undefined;

  let includesBreakfast: boolean | undefined;
  if (body['includes_breakfast'] !== undefined) {
    if (typeof body['includes_breakfast'] !== 'boolean') {
      validador.agregarError('includes_breakfast', 'includes_breakfast debe ser booleano');
    } else {
      includesBreakfast = body['includes_breakfast'];
    }
  }
  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const roomType = estado.tables.room_types.find((rt) => rt.id === id);
  if (!roomType) {
    throw noEncontrado('Tipo de habitación');
  }

  if (name !== undefined) roomType.name = name;
  if (description !== undefined) roomType.description = description;
  if (maxPeople !== undefined) roomType.max_people = maxPeople;
  if (includesBreakfast !== undefined) roomType.includes_breakfast = includesBreakfast;
  if (status !== undefined) roomType.status = status;

  ctx.almacen.guardar();
  return { status: 200, body: clonarJson(roomType) };
}

export function deleteRoomType(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const roomType = estado.tables.room_types.find((rt) => rt.id === id);
  if (!roomType) {
    throw noEncontrado('Tipo de habitación');
  }

  roomType.status = 'INACTIVE';
  ctx.almacen.guardar();
  return { status: 204, body: null };
}
