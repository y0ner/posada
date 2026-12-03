import { clonarJson } from '../almacen';
import { CatalogStatus, DemoHotelRow, RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  asegurarObjeto,
  esAdmin,
  leerEstadoCatalogoQuery,
  leerIdParam,
  leerNumeroCoercionado,
  leerTextoOpcionalNullable,
  leerTextoRequerido,
  noEncontrado,
  puedeVerHotel,
  usuarioDe,
} from './comun';

function leerEstrellasOpcional(
  valor: unknown,
  validador: ValidadorCampos,
): number | null | undefined {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  const num = leerNumeroCoercionado(valor);
  if (Number.isNaN(num)) {
    validador.agregarError('stars', 'Las estrellas deben ser un número');
    return undefined;
  }
  if (!Number.isInteger(num)) {
    validador.agregarError('stars', 'Las estrellas deben ser un entero');
    return undefined;
  }
  if (num < 1 || num > 5) {
    validador.agregarError('stars', 'Las estrellas deben estar entre 1 y 5');
    return undefined;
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

export function getAllHotels(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const status = leerEstadoCatalogoQuery(ctx.peticion.query['status'], validador) ?? 'ACTIVE';
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const admin = esAdmin(ctx);
  const hotelUsuario = usuarioDe(ctx).hotel_id;

  const hotels = estado.tables.hotels
    .filter((h) => h.status === status && (admin || h.id === hotelUsuario))
    .sort((a, b) => a.id - b.id)
    .map((h) => clonarJson(h));

  return { status: 200, body: hotels };
}

export function getHotelById(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const hotel = estado.tables.hotels.find((h) => h.id === id);
  if (!hotel || !puedeVerHotel(ctx, hotel.id)) {
    throw noEncontrado('Hotel');
  }
  return { status: 200, body: clonarJson(hotel) };
}

export function createHotel(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const name = leerTextoRequerido(body['name'], validador, 'name', 'El nombre');
  const address = leerTextoRequerido(body['address'], validador, 'address', 'La dirección');
  const city = leerTextoRequerido(body['city'], validador, 'city', 'La ciudad');
  const country = leerTextoRequerido(body['country'], validador, 'country', 'El país');
  const phone = leerTextoOpcionalNullable(body['phone'], validador, 'phone');
  const stars = leerEstrellasOpcional(body['stars'], validador);
  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const nuevo: DemoHotelRow = {
    id: ctx.almacen.siguienteId('hotels'),
    name,
    address,
    city,
    country,
    phone: phone ?? null,
    stars: stars ?? null,
    status: status ?? 'ACTIVE',
  };
  estado.tables.hotels.push(nuevo);
  ctx.almacen.guardar();

  return { status: 201, body: clonarJson(nuevo) };
}

export function updateHotel(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const name =
    body['name'] !== undefined
      ? leerTextoRequerido(body['name'], validador, 'name', 'El nombre')
      : undefined;
  const address =
    body['address'] !== undefined
      ? leerTextoRequerido(body['address'], validador, 'address', 'La dirección')
      : undefined;
  const city =
    body['city'] !== undefined
      ? leerTextoRequerido(body['city'], validador, 'city', 'La ciudad')
      : undefined;
  const country =
    body['country'] !== undefined
      ? leerTextoRequerido(body['country'], validador, 'country', 'El país')
      : undefined;
  const phone = leerTextoOpcionalNullable(body['phone'], validador, 'phone');
  const stars = leerEstrellasOpcional(body['stars'], validador);
  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const hotel = estado.tables.hotels.find((h) => h.id === id);
  if (!hotel || !puedeVerHotel(ctx, hotel.id)) {
    throw noEncontrado('Hotel');
  }

  if (name !== undefined) hotel.name = name;
  if (address !== undefined) hotel.address = address;
  if (city !== undefined) hotel.city = city;
  if (country !== undefined) hotel.country = country;
  if (phone !== undefined) hotel.phone = phone;
  if (stars !== undefined) hotel.stars = stars;
  if (status !== undefined) hotel.status = status;

  ctx.almacen.guardar();
  return { status: 200, body: clonarJson(hotel) };
}

export function deleteHotel(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const hotel = estado.tables.hotels.find((h) => h.id === id);
  if (!hotel || !puedeVerHotel(ctx, hotel.id)) {
    throw noEncontrado('Hotel');
  }

  hotel.status = 'INACTIVE';
  ctx.almacen.guardar();
  return { status: 204, body: null };
}
