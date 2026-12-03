import { clonarJson } from '../almacen';
import { CatalogStatus, DemoServiceRow, RespuestaDemo } from '../tipos';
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
  textoNoVacioQuery,
} from './comun';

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

export function getAllServices(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const status = leerEstadoCatalogoQuery(ctx.peticion.query['status'], validador) ?? 'ACTIVE';
  const category = textoNoVacioQuery(ctx.peticion.query['category']);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const services = estado.tables.services
    .filter(
      (s) =>
        s.status === status &&
        (category === undefined || s.category === category),
    )
    .sort((a, b) => a.id - b.id)
    .map((s) => ({ ...clonarJson(s), price: Number(s.price) }));

  return { status: 200, body: services };
}

export function getServiceById(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const service = estado.tables.services.find((s) => s.id === id);
  if (!service) {
    throw noEncontrado('Servicio');
  }
  return { status: 200, body: { ...clonarJson(service), price: Number(service.price) } };
}

export function createService(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const name = leerTextoRequerido(body['name'], validador, 'name', 'El nombre');
  const description = leerTextoOpcionalNullable(body['description'], validador, 'description');

  const price = leerNumeroCoercionado(body['price']);
  if (!Number.isFinite(price)) {
    validador.agregarError('price', 'El precio debe ser un número');
  } else if (price < 0) {
    validador.agregarError('price', 'El precio no puede ser negativo');
  }

  const category = leerTextoOpcionalNullable(body['category'], validador, 'category');
  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const nuevo: DemoServiceRow = {
    id: ctx.almacen.siguienteId('services'),
    name,
    description: description ?? null,
    price,
    category: category ?? null,
    status: status ?? 'ACTIVE',
  };
  estado.tables.services.push(nuevo);
  ctx.almacen.guardar();

  return { status: 201, body: clonarJson(nuevo) };
}

export function updateService(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const name =
    body['name'] !== undefined
      ? leerTextoRequerido(body['name'], validador, 'name', 'El nombre')
      : undefined;
  const description = leerTextoOpcionalNullable(body['description'], validador, 'description');

  let price: number | undefined;
  if (body['price'] !== undefined) {
    price = leerNumeroCoercionado(body['price']);
    if (!Number.isFinite(price)) {
      validador.agregarError('price', 'El precio debe ser un número');
    } else if (price < 0) {
      validador.agregarError('price', 'El precio no puede ser negativo');
    }
  }

  const category = leerTextoOpcionalNullable(body['category'], validador, 'category');
  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const service = estado.tables.services.find((s) => s.id === id);
  if (!service) {
    throw noEncontrado('Servicio');
  }

  if (name !== undefined) service.name = name;
  if (description !== undefined) service.description = description;
  if (price !== undefined) service.price = price;
  if (category !== undefined) service.category = category;
  if (status !== undefined) service.status = status;

  ctx.almacen.guardar();
  return { status: 200, body: { ...clonarJson(service), price: Number(service.price) } };
}

export function deleteService(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const service = estado.tables.services.find((s) => s.id === id);
  if (!service) {
    throw noEncontrado('Servicio');
  }

  service.status = 'INACTIVE';
  ctx.almacen.guardar();
  return { status: 204, body: null };
}
