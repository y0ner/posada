import { CatalogStatus, DemoRoomRow, RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  asegurarObjeto,
  conflicto,
  esAdmin,
  hotelActivo,
  leerEstadoCatalogoQuery,
  leerIdOpcionalQuery,
  leerIdParam,
  leerNumeroCoercionado,
  leerTextoOpcionalNullable,
  noEncontrado,
  puedeVerHotel,
  serializarHabitacion,
} from './comun';

function leerEnteroPositivoBody(
  valor: unknown,
  validador: ValidadorCampos,
  campo: string,
  mensaje: string,
): number {
  const num = leerNumeroCoercionado(valor);
  if (!Number.isInteger(num) || num <= 0) {
    validador.agregarError(campo, mensaje);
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

export function getAllRooms(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const status = leerEstadoCatalogoQuery(ctx.peticion.query['status'], validador) ?? 'ACTIVE';
  leerIdOpcionalQuery(ctx.peticion.query['hotel_id'], validador, 'hotel_id', 'El hotel es inválido');
  const roomtypeId = leerIdOpcionalQuery(
    ctx.peticion.query['roomtype_id'],
    validador,
    'roomtype_id',
    'El tipo de habitación es inválido',
  );
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const hotelId = hotelActivo(ctx);

  const rooms = estado.tables.rooms
    .filter(
      (r) =>
        r.hotel_id === hotelId &&
        r.status === status &&
        (roomtypeId === undefined || r.roomtype_id === roomtypeId),
    )
    .sort((a, b) => a.number - b.number)
    .map((r) => serializarHabitacion(r, estado));

  return { status: 200, body: rooms };
}

export function getRoomById(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const room = estado.tables.rooms.find((r) => r.id === id);
  if (!room || !puedeVerHotel(ctx, room.hotel_id)) {
    throw noEncontrado('Habitación');
  }
  return { status: 200, body: serializarHabitacion(room, estado) };
}

export function createRoom(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const roomNumber = leerEnteroPositivoBody(
    body['number'],
    validador,
    'number',
    'El número de habitación debe ser un entero positivo',
  );
  const floorNum = leerNumeroCoercionado(body['floor']);
  if (Number.isNaN(floorNum)) {
    validador.agregarError('floor', 'El piso debe ser un número');
  } else if (!Number.isInteger(floorNum)) {
    validador.agregarError('floor', 'El piso debe ser un entero');
  }

  const capacityNum = leerNumeroCoercionado(body['capacity']);
  if (Number.isNaN(capacityNum)) {
    validador.agregarError('capacity', 'La capacidad debe ser un número');
  } else if (!Number.isInteger(capacityNum)) {
    validador.agregarError('capacity', 'La capacidad debe ser un entero');
  } else if (capacityNum < 1) {
    validador.agregarError('capacity', 'La capacidad debe ser al menos 1');
  }

  const description = leerTextoOpcionalNullable(body['description'], validador, 'description');

  const basePrice = leerNumeroCoercionado(body['base_price']);
  if (!Number.isFinite(basePrice)) {
    validador.agregarError('base_price', 'El precio base debe ser un número');
  } else if (basePrice < 0) {
    validador.agregarError('base_price', 'El precio base no puede ser negativo');
  }

  let available = true;
  if (body['available'] !== undefined) {
    if (typeof body['available'] !== 'boolean') {
      validador.agregarError('available', 'available debe ser booleano');
    } else {
      available = body['available'];
    }
  }

  const roomtypeId = leerEnteroPositivoBody(
    body['roomtype_id'],
    validador,
    'roomtype_id',
    'El tipo de habitación es inválido',
  );

  let hotelIdBody: number | undefined;
  if (body['hotel_id'] !== undefined) {
    hotelIdBody = leerEnteroPositivoBody(
      body['hotel_id'],
      validador,
      'hotel_id',
      'El hotel es inválido',
    );
  }

  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const hotelId = esAdmin(ctx) && hotelIdBody !== undefined ? hotelIdBody : hotelActivo(ctx);

  const hotel = estado.tables.hotels.find((h) => h.id === hotelId);
  if (!hotel) {
    throw noEncontrado('Hotel');
  }

  const roomType = estado.tables.room_types.find((rt) => rt.id === roomtypeId);
  if (!roomType) {
    throw noEncontrado('Tipo de habitación');
  }

  const duplicada = estado.tables.rooms.find(
    (r) => r.hotel_id === hotelId && r.number === roomNumber,
  );
  if (duplicada) {
    throw conflicto(`Ya existe una habitación con el número ${roomNumber} en este hotel`);
  }

  const nueva: DemoRoomRow = {
    id: ctx.almacen.siguienteId('rooms'),
    number: roomNumber,
    floor: floorNum,
    capacity: capacityNum,
    description: description ?? null,
    base_price: basePrice,
    available,
    roomtype_id: roomtypeId,
    hotel_id: hotelId,
    status: status ?? 'ACTIVE',
  };
  estado.tables.rooms.push(nueva);
  ctx.almacen.guardar();

  return { status: 201, body: serializarHabitacion(nueva, estado) };
}

export function updateRoom(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const roomNumber =
    body['number'] !== undefined
      ? leerEnteroPositivoBody(
          body['number'],
          validador,
          'number',
          'El número de habitación debe ser un entero positivo',
        )
      : undefined;

  let floorNum: number | undefined;
  if (body['floor'] !== undefined) {
    floorNum = leerNumeroCoercionado(body['floor']);
    if (Number.isNaN(floorNum)) {
      validador.agregarError('floor', 'El piso debe ser un número');
    } else if (!Number.isInteger(floorNum)) {
      validador.agregarError('floor', 'El piso debe ser un entero');
    }
  }

  let capacityNum: number | undefined;
  if (body['capacity'] !== undefined) {
    capacityNum = leerNumeroCoercionado(body['capacity']);
    if (Number.isNaN(capacityNum)) {
      validador.agregarError('capacity', 'La capacidad debe ser un número');
    } else if (!Number.isInteger(capacityNum)) {
      validador.agregarError('capacity', 'La capacidad debe ser un entero');
    } else if (capacityNum < 1) {
      validador.agregarError('capacity', 'La capacidad debe ser al menos 1');
    }
  }

  const description = leerTextoOpcionalNullable(body['description'], validador, 'description');

  let basePrice: number | undefined;
  if (body['base_price'] !== undefined) {
    basePrice = leerNumeroCoercionado(body['base_price']);
    if (!Number.isFinite(basePrice)) {
      validador.agregarError('base_price', 'El precio base debe ser un número');
    } else if (basePrice < 0) {
      validador.agregarError('base_price', 'El precio base no puede ser negativo');
    }
  }

  let available: boolean | undefined;
  if (body['available'] !== undefined) {
    if (typeof body['available'] !== 'boolean') {
      validador.agregarError('available', 'available debe ser booleano');
    } else {
      available = body['available'];
    }
  }

  const roomtypeId =
    body['roomtype_id'] !== undefined
      ? leerEnteroPositivoBody(
          body['roomtype_id'],
          validador,
          'roomtype_id',
          'El tipo de habitación es inválido',
        )
      : undefined;

  const hotelIdBody =
    body['hotel_id'] !== undefined
      ? leerEnteroPositivoBody(body['hotel_id'], validador, 'hotel_id', 'El hotel es inválido')
      : undefined;

  const status = leerEstadoCatalogoBody(body['status'], validador);
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const room = estado.tables.rooms.find((r) => r.id === id);
  if (!room || !puedeVerHotel(ctx, room.hotel_id)) {
    throw noEncontrado('Habitación');
  }

  const hotelId = esAdmin(ctx) && hotelIdBody !== undefined ? hotelIdBody : room.hotel_id;
  if (hotelId !== room.hotel_id) {
    const hotel = estado.tables.hotels.find((h) => h.id === hotelId);
    if (!hotel) {
      throw noEncontrado('Hotel');
    }
  }

  if (roomtypeId !== undefined && roomtypeId !== room.roomtype_id) {
    const roomType = estado.tables.room_types.find((rt) => rt.id === roomtypeId);
    if (!roomType) {
      throw noEncontrado('Tipo de habitación');
    }
  }

  const targetNumber = roomNumber ?? room.number;
  const duplicada = estado.tables.rooms.find(
    (r) => r.hotel_id === hotelId && r.number === targetNumber && r.id !== room.id,
  );
  if (duplicada) {
    throw conflicto(`Ya existe una habitación con el número ${targetNumber} en este hotel`);
  }

  if (roomNumber !== undefined) room.number = roomNumber;
  if (floorNum !== undefined) room.floor = floorNum;
  if (capacityNum !== undefined) room.capacity = capacityNum;
  if (description !== undefined) room.description = description;
  if (basePrice !== undefined) room.base_price = basePrice;
  if (available !== undefined) room.available = available;
  if (roomtypeId !== undefined) room.roomtype_id = roomtypeId;
  if (status !== undefined) room.status = status;
  room.hotel_id = hotelId;

  ctx.almacen.guardar();
  return { status: 200, body: serializarHabitacion(room, estado) };
}

export function deleteRoom(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const room = estado.tables.rooms.find((r) => r.id === id);
  if (!room || !puedeVerHotel(ctx, room.hotel_id)) {
    throw noEncontrado('Habitación');
  }

  room.status = 'INACTIVE';
  ctx.almacen.guardar();
  return { status: 204, body: null };
}
