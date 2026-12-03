import { clonarJson } from '../almacen';
import { ESTADOS_RESERVA, puedeTransicionar } from '../dominio/reservas';
import {
  DemoCheckinRow,
  DemoCheckoutRow,
  DemoReservationRow,
  ReservationStatus,
  RespuestaDemo,
} from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  asegurarObjeto,
  calcularMontosDeReserva,
  conflicto,
  cotizarReserva,
  esAdmin,
  habitacionesDisponibles,
  hotelActivo,
  leerFechaHoraOpcional,
  leerFechaYmdOpcional,
  leerFechaYmdOpcionalQuery,
  leerFechaYmdRequerida,
  leerIdOpcionalQuery,
  leerIdParam,
  leerTextoOpcionalNullable,
  noEncontrado,
  obtenerReservaAutorizada,
  puedeVerHotel,
  serializarReserva,
  solicitudInvalida,
  textoNoVacioQuery,
  usuarioDe,
  validarYCotizarEstancia,
} from './comun';

function leerEnteroPositivoRequerido(
  valor: unknown,
  validador: ValidadorCampos,
  campo: string,
  mensaje: string,
): number {
  if (typeof valor !== 'number' || !Number.isInteger(valor) || valor <= 0) {
    validador.agregarError(campo, mensaje);
    return 1;
  }
  return valor;
}

function leerEnteroPositivoQueryRequerido(
  valor: string | undefined,
  validador: ValidadorCampos,
  campo: string,
  mensaje: string,
): number {
  const limpio = textoNoVacioQuery(valor);
  const num = limpio !== undefined ? Number(limpio) : Number.NaN;
  if (!Number.isInteger(num) || num <= 0) {
    validador.agregarError(campo, mensaje);
    return 1;
  }
  return num;
}

function leerEstadoReservaQuery(
  valor: string | undefined,
  validador: ValidadorCampos,
): ReservationStatus | undefined {
  const limpio = textoNoVacioQuery(valor);
  if (limpio === undefined) return undefined;
  if (!(ESTADOS_RESERVA as readonly string[]).includes(limpio)) {
    validador.agregarError('status', 'Estado de reserva inválido');
    return undefined;
  }
  return limpio as ReservationStatus;
}

export function getAllReservations(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const status = leerEstadoReservaQuery(ctx.peticion.query['status'], validador);
  const from = leerFechaYmdOpcionalQuery(
    ctx.peticion.query['from'],
    validador,
    'from',
    'Formato de fecha esperado: YYYY-MM-DD',
  );
  const to = leerFechaYmdOpcionalQuery(
    ctx.peticion.query['to'],
    validador,
    'to',
    'Formato de fecha esperado: YYYY-MM-DD',
  );
  const clientId = leerIdOpcionalQuery(
    ctx.peticion.query['client_id'],
    validador,
    'client_id',
    'client_id inválido',
  );
  const roomId = leerIdOpcionalQuery(
    ctx.peticion.query['room_id'],
    validador,
    'room_id',
    'room_id inválido',
  );
  leerIdOpcionalQuery(ctx.peticion.query['hotel_id'], validador, 'hotel_id', 'El hotel es inválido');

  if (from && to && to < from) {
    validador.agregarError('to', 'La fecha final debe ser mayor o igual a la inicial');
  }
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const hotelId = hotelActivo(ctx);

  const reservations = estado.tables.reservations
    .filter((r) => {
      if (r.hotel_id !== hotelId) return false;
      if (status !== undefined) {
        if (r.status !== status) return false;
      } else if (r.status === 'CANCELLED') {
        return false;
      }
      if (clientId !== undefined && r.client_id !== clientId) return false;
      if (roomId !== undefined && r.room_id !== roomId) return false;
      if (from && r.end_date < from) return false;
      if (to && r.start_date > to) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.start_date !== b.start_date) {
        return a.start_date < b.start_date ? -1 : 1;
      }
      return b.id - a.id;
    })
    .map((r) => serializarReserva(r, estado, { detalle: false }));

  return { status: 200, body: reservations };
}

export function getReservationById(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const estado = ctx.almacen.obtenerEstado();
  const reservation = estado.tables.reservations.find((r) => r.id === id);
  if (!reservation || !puedeVerHotel(ctx, reservation.hotel_id)) {
    throw noEncontrado('Reserva');
  }

  return { status: 200, body: serializarReserva(reservation, estado, { detalle: true }) };
}

export function quoteReservation(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const roomId = leerEnteroPositivoQueryRequerido(
    ctx.peticion.query['room_id'],
    validador,
    'room_id',
    'room_id debe ser un entero positivo',
  );
  const startDate = leerFechaYmdRequerida(
    ctx.peticion.query['start_date'],
    validador,
    'start_date',
  );
  const endDate = leerFechaYmdRequerida(
    ctx.peticion.query['end_date'],
    validador,
    'end_date',
  );
  const guests = leerEnteroPositivoQueryRequerido(
    ctx.peticion.query['number_of_guests'],
    validador,
    'number_of_guests',
    'Debe haber al menos 1 huésped',
  );
  const excludeId = leerIdOpcionalQuery(
    ctx.peticion.query['exclude_id'],
    validador,
    'exclude_id',
    'exclude_id inválido',
  );

  if (startDate && endDate && endDate <= startDate) {
    validador.agregarError('end_date', 'La fecha de salida debe ser posterior a la de llegada');
  }
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const resultado = cotizarReserva(estado, {
    roomId,
    startDate,
    endDate,
    guests,
    excludeId,
    hotelIdPermitido: esAdmin(ctx) ? null : usuarioDe(ctx).hotel_id,
  });

  return { status: 200, body: resultado };
}

export function checkAvailability(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const startDate = leerFechaYmdRequerida(
    ctx.peticion.query['start_date'],
    validador,
    'start_date',
  );
  const endDate = leerFechaYmdRequerida(
    ctx.peticion.query['end_date'],
    validador,
    'end_date',
  );
  const guests = leerIdOpcionalQuery(
    ctx.peticion.query['number_of_guests'],
    validador,
    'number_of_guests',
    'Debe haber al menos 1 huésped',
  );
  leerIdOpcionalQuery(ctx.peticion.query['hotel_id'], validador, 'hotel_id', 'El hotel es inválido');

  if (startDate && endDate && endDate <= startDate) {
    validador.agregarError('end_date', 'La fecha de salida debe ser posterior a la de llegada');
  }
  validador.lanzarSiHayErrores();

  const estado = ctx.almacen.obtenerEstado();
  const disponibles = habitacionesDisponibles(estado, {
    hotelId: hotelActivo(ctx),
    startDate,
    endDate,
    guests,
  });

  return { status: 200, body: disponibles };
}

export function createReservation(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const clientId = leerEnteroPositivoRequerido(
    body['client_id'],
    validador,
    'client_id',
    'client_id debe ser un entero positivo',
  );
  const roomId = leerEnteroPositivoRequerido(
    body['room_id'],
    validador,
    'room_id',
    'room_id debe ser un entero positivo',
  );
  const startDate = leerFechaYmdRequerida(body['start_date'], validador, 'start_date');
  const endDate = leerFechaYmdRequerida(body['end_date'], validador, 'end_date');
  const guests = leerEnteroPositivoRequerido(
    body['number_of_guests'],
    validador,
    'number_of_guests',
    'Debe haber al menos 1 huésped',
  );

  let status: 'PENDING' | 'CONFIRMED' = 'PENDING';
  if (body['status'] !== undefined) {
    if (body['status'] !== 'PENDING' && body['status'] !== 'CONFIRMED') {
      validador.agregarError('status', 'El estado inicial debe ser PENDING o CONFIRMED');
    } else {
      status = body['status'];
    }
  }

  const notes = leerTextoOpcionalNullable(body['notes'], validador, 'notes');

  let hotelIdBody: number | undefined;
  if (body['hotel_id'] !== undefined) {
    hotelIdBody = leerEnteroPositivoRequerido(
      body['hotel_id'],
      validador,
      'hotel_id',
      'hotel_id inválido',
    );
  }

  if (startDate && endDate && endDate <= startDate) {
    validador.agregarError('end_date', 'La fecha de salida debe ser posterior a la de llegada');
  }
  validador.lanzarSiHayErrores();

  if (hotelIdBody !== undefined && !esAdmin(ctx) && hotelIdBody !== usuarioDe(ctx).hotel_id) {
    throw noEncontrado('Habitación');
  }

  const estancia = validarYCotizarEstancia(ctx, {
    hotelIdEsperado: hotelIdBody,
    clientId,
    roomId,
    startDate,
    endDate,
    guests,
  });

  const estado = ctx.almacen.obtenerEstado();
  const nueva: DemoReservationRow = {
    id: ctx.almacen.siguienteId('reservations'),
    client_id: clientId,
    room_id: roomId,
    start_date: startDate,
    end_date: endDate,
    checkin_date: null,
    checkout_date: null,
    number_of_guests: guests,
    room_amount: estancia.room_amount,
    rate_id: estancia.rate_id,
    hotel_id: estancia.hotelId,
    reservation_date: new Date().toISOString(),
    status,
    notes: notes ?? null,
  };
  estado.tables.reservations.push(nueva);
  ctx.almacen.guardar();

  return { status: 201, body: serializarReserva(nueva, estado, { detalle: false }) };
}

export function updateReservation(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const clientIdBody =
    body['client_id'] !== undefined
      ? leerEnteroPositivoRequerido(
          body['client_id'],
          validador,
          'client_id',
          'client_id debe ser un entero positivo',
        )
      : undefined;
  const roomIdBody =
    body['room_id'] !== undefined
      ? leerEnteroPositivoRequerido(
          body['room_id'],
          validador,
          'room_id',
          'room_id debe ser un entero positivo',
        )
      : undefined;
  const startDateBody = leerFechaYmdOpcional(body['start_date'], validador, 'start_date');
  const endDateBody = leerFechaYmdOpcional(body['end_date'], validador, 'end_date');
  const guestsBody =
    body['number_of_guests'] !== undefined
      ? leerEnteroPositivoRequerido(
          body['number_of_guests'],
          validador,
          'number_of_guests',
          'Debe haber al menos 1 huésped',
        )
      : undefined;
  const notesBody = leerTextoOpcionalNullable(body['notes'], validador, 'notes');

  if (startDateBody && endDateBody && endDateBody <= startDateBody) {
    validador.agregarError('end_date', 'La fecha de salida debe ser posterior a la de llegada');
  }
  validador.lanzarSiHayErrores();

  const reserva = obtenerReservaAutorizada(ctx, id);
  if (reserva.status !== 'PENDING' && reserva.status !== 'CONFIRMED') {
    throw conflicto('Solo se pueden editar reservas en estado PENDING o CONFIRMED');
  }

  const clientId = clientIdBody ?? reserva.client_id;
  const roomId = roomIdBody ?? reserva.room_id;
  const startDate = startDateBody ?? reserva.start_date;
  const endDate = endDateBody ?? reserva.end_date;
  const guests = guestsBody ?? reserva.number_of_guests;
  const notes = notesBody !== undefined ? notesBody : reserva.notes;

  if (endDate <= startDate) {
    throw solicitudInvalida('La fecha de salida debe ser posterior a la de llegada', {
      end_date: 'Debe ser posterior a start_date',
    });
  }

  const estancia = validarYCotizarEstancia(ctx, {
    hotelIdEsperado: reserva.hotel_id,
    clientId,
    roomId,
    startDate,
    endDate,
    guests,
    excludeId: reserva.id,
    verificarClienteActivo: clientIdBody !== undefined,
  });

  reserva.client_id = clientId;
  reserva.room_id = roomId;
  reserva.start_date = startDate;
  reserva.end_date = endDate;
  reserva.number_of_guests = guests;
  reserva.notes = notes;
  reserva.room_amount = estancia.room_amount;
  reserva.rate_id = estancia.rate_id;

  ctx.almacen.guardar();
  const estado = ctx.almacen.obtenerEstado();
  return { status: 200, body: serializarReserva(reserva, estado, { detalle: false }) };
}

export function confirmReservation(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const reserva = obtenerReservaAutorizada(ctx, id);
  if (!puedeTransicionar(reserva.status, 'CONFIRMED')) {
    throw conflicto(`No se puede confirmar una reserva en estado ${reserva.status}`);
  }

  reserva.status = 'CONFIRMED';
  ctx.almacen.guardar();

  const estado = ctx.almacen.obtenerEstado();
  return { status: 200, body: serializarReserva(reserva, estado, { detalle: false }) };
}

export function cancelReservation(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const reserva = obtenerReservaAutorizada(ctx, id);
  if (!puedeTransicionar(reserva.status, 'CANCELLED')) {
    throw conflicto(`No se puede cancelar una reserva en estado ${reserva.status}`);
  }

  const estado = ctx.almacen.obtenerEstado();
  const pagosActivos = estado.tables.payments.filter(
    (p) => p.reservation_id === reserva.id && p.status === 'ACTIVE',
  ).length;
  if (pagosActivos > 0) {
    throw conflicto('No se puede cancelar una reserva con pagos activos');
  }

  reserva.status = 'CANCELLED';
  ctx.almacen.guardar();
  return { status: 200, body: serializarReserva(reserva, estado, { detalle: false }) };
}

export function checkInReservation(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const rawBody = ctx.peticion.body ?? {};
  const body = asegurarObjeto(rawBody);
  const validador = new ValidadorCampos();
  const time = leerFechaHoraOpcional(body['time'], validador, 'time');
  const observation = leerTextoOpcionalNullable(body['observation'], validador, 'observation');
  validador.lanzarSiHayErrores();

  const hora = time ?? new Date().toISOString();
  const reserva = obtenerReservaAutorizada(ctx, id);
  if (!puedeTransicionar(reserva.status, 'CHECKED_IN')) {
    throw conflicto(`No se puede hacer check-in desde estado ${reserva.status}`);
  }

  const estado = ctx.almacen.obtenerEstado();
  const existente = estado.tables.checkins.find((c) => c.reservation_id === reserva.id);
  if (existente) {
    throw conflicto('La reserva ya tiene un check-in registrado');
  }

  const creado: DemoCheckinRow = {
    id: ctx.almacen.siguienteId('checkins'),
    reservation_id: reserva.id,
    time: hora,
    observation: observation ?? null,
  };
  estado.tables.checkins.push(creado);
  reserva.status = 'CHECKED_IN';
  reserva.checkin_date = hora;
  ctx.almacen.guardar();

  return { status: 201, body: clonarJson(creado) };
}

export function checkOutReservation(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const rawBody = ctx.peticion.body ?? {};
  const body = asegurarObjeto(rawBody);
  const validador = new ValidadorCampos();
  const time = leerFechaHoraOpcional(body['time'], validador, 'time');
  const observation = leerTextoOpcionalNullable(body['observation'], validador, 'observation');
  validador.lanzarSiHayErrores();

  const hora = time ?? new Date().toISOString();
  const reserva = obtenerReservaAutorizada(ctx, id);
  if (!puedeTransicionar(reserva.status, 'CHECKED_OUT')) {
    throw conflicto(`No se puede hacer check-out desde estado ${reserva.status}`);
  }

  const estado = ctx.almacen.obtenerEstado();
  const existente = estado.tables.checkouts.find((c) => c.reservation_id === reserva.id);
  if (existente) {
    throw conflicto('La reserva ya tiene un check-out registrado');
  }

  const montos = calcularMontosDeReserva(reserva, estado);
  if (montos.balance > 0) {
    throw conflicto(`Saldo pendiente: ${montos.balance}`);
  }

  const creado: DemoCheckoutRow = {
    id: ctx.almacen.siguienteId('checkouts'),
    reservation_id: reserva.id,
    time: hora,
    observation: observation ?? null,
  };
  estado.tables.checkouts.push(creado);
  reserva.status = 'CHECKED_OUT';
  reserva.checkout_date = hora;
  ctx.almacen.guardar();

  return { status: 201, body: clonarJson(creado) };
}
