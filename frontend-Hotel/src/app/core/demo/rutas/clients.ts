import { clonarJson } from '../almacen';
import { CatalogStatus, DemoClientRow, RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  asegurarObjeto,
  conflicto,
  esAdmin,
  hotelActivo,
  leerEmail,
  leerEstadoCatalogoQuery,
  leerIdOpcionalQuery,
  leerIdParam,
  leerNumeroCoercionado,
  leerTextoOpcionalNullable,
  leerTextoRequerido,
  noEncontrado,
  puedeVerHotel,
  textoNoVacioQuery,
} from './comun';

function leerEmailOpcionalNullable(
  valor: unknown,
  validador: ValidadorCampos,
): string | null | undefined {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  return leerEmail(valor, validador, 'email');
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

export function getAllClients(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const status = leerEstadoCatalogoQuery(ctx.peticion.query['status'], validador) ?? 'ACTIVE';
  leerIdOpcionalQuery(ctx.peticion.query['hotel_id'], validador, 'hotel_id', 'El hotel es inválido');
  const q = textoNoVacioQuery(ctx.peticion.query['q']);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const hotelId = hotelActivo(ctx);
  const termino = q?.toLowerCase();

  const clients = estado.tables.clients
    .filter((c) => {
      if (c.hotel_id !== hotelId || c.status !== status) return false;
      if (!termino) return true;
      return (
        c.first_name.toLowerCase().includes(termino) ||
        c.last_name.toLowerCase().includes(termino) ||
        c.document.toLowerCase().includes(termino) ||
        (c.email ?? '').toLowerCase().includes(termino)
      );
    })
    .sort((a, b) => a.id - b.id)
    .map((c) => clonarJson(c));

  return { status: 200, body: clients };
}

export function getClientById(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const client = estado.tables.clients.find((c) => c.id === id);
  if (!client || !puedeVerHotel(ctx, client.hotel_id)) {
    throw noEncontrado('Cliente');
  }
  return { status: 200, body: clonarJson(client) };
}

export function createClient(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const firstName = leerTextoRequerido(body['first_name'], validador, 'first_name', 'El nombre');
  const lastName = leerTextoRequerido(body['last_name'], validador, 'last_name', 'El apellido');
  const document = leerTextoRequerido(body['document'], validador, 'document', 'El documento');
  const phone = leerTextoOpcionalNullable(body['phone'], validador, 'phone');
  const email = leerEmailOpcionalNullable(body['email'], validador);
  const nationality = leerTextoOpcionalNullable(body['nationality'], validador, 'nationality');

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

  const duplicado = estado.tables.clients.find(
    (c) => c.hotel_id === hotelId && c.document === document,
  );
  if (duplicado) {
    throw conflicto(`Ya existe un cliente con el documento ${document} en este hotel`);
  }

  const nuevo: DemoClientRow = {
    id: ctx.almacen.siguienteId('clients'),
    first_name: firstName,
    last_name: lastName,
    document,
    phone: phone ?? null,
    email: email ?? null,
    nationality: nationality ?? null,
    hotel_id: hotelId,
    status: status ?? 'ACTIVE',
  };
  estado.tables.clients.push(nuevo);
  ctx.almacen.guardar();

  return { status: 201, body: clonarJson(nuevo) };
}

export function updateClient(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const firstName =
    body['first_name'] !== undefined
      ? leerTextoRequerido(body['first_name'], validador, 'first_name', 'El nombre')
      : undefined;
  const lastName =
    body['last_name'] !== undefined
      ? leerTextoRequerido(body['last_name'], validador, 'last_name', 'El apellido')
      : undefined;
  const document =
    body['document'] !== undefined
      ? leerTextoRequerido(body['document'], validador, 'document', 'El documento')
      : undefined;
  const phone = leerTextoOpcionalNullable(body['phone'], validador, 'phone');
  const email = leerEmailOpcionalNullable(body['email'], validador);
  const nationality = leerTextoOpcionalNullable(body['nationality'], validador, 'nationality');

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
  const client = estado.tables.clients.find((c) => c.id === id);
  if (!client || !puedeVerHotel(ctx, client.hotel_id)) {
    throw noEncontrado('Cliente');
  }

  const hotelId = esAdmin(ctx) && hotelIdBody !== undefined ? hotelIdBody : client.hotel_id;
  if (hotelId !== client.hotel_id) {
    const hotel = estado.tables.hotels.find((h) => h.id === hotelId);
    if (!hotel) {
      throw noEncontrado('Hotel');
    }
  }

  const targetDocument = document ?? client.document;
  const duplicado = estado.tables.clients.find(
    (c) =>
      c.hotel_id === hotelId &&
      c.document === targetDocument &&
      c.id !== client.id,
  );
  if (duplicado) {
    throw conflicto(`Ya existe un cliente con el documento ${targetDocument} en este hotel`);
  }

  if (firstName !== undefined) client.first_name = firstName;
  if (lastName !== undefined) client.last_name = lastName;
  if (document !== undefined) client.document = document;
  if (phone !== undefined) client.phone = phone;
  if (email !== undefined) client.email = email;
  if (nationality !== undefined) client.nationality = nationality;
  if (status !== undefined) client.status = status;
  client.hotel_id = hotelId;

  ctx.almacen.guardar();
  return { status: 200, body: clonarJson(client) };
}

export function deleteClient(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const client = estado.tables.clients.find((c) => c.id === id);
  if (!client || !puedeVerHotel(ctx, client.hotel_id)) {
    throw noEncontrado('Cliente');
  }

  client.status = 'INACTIVE';
  ctx.almacen.guardar();
  return { status: 204, body: null };
}
