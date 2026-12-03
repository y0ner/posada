import { clonarJson } from '../almacen';
import { METODOS_PAGO, redondear } from '../dominio/reservas';
import { DemoPaymentRow, EstadoDemo, PaymentMethod, PaymentRecordStatus, RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  asegurarObjeto,
  calcularMontosDeReserva,
  conflicto,
  construirFiltroFechaHora,
  cumpleFiltroFechaHora,
  hotelActivo,
  leerFechaHoraOpcional,
  leerIdOpcionalQuery,
  leerIdParam,
  leerTextoOpcionalNullable,
  noEncontrado,
  obtenerReservaAutorizada,
  puedeVerHotel,
  solicitudInvalida,
  textoNoVacioQuery,
} from './comun';

function serializarPago(pago: DemoPaymentRow, estado: EstadoDemo) {
  const reserva = estado.tables.reservations.find((r) => r.id === pago.reservation_id) ?? null;
  return {
    ...clonarJson(pago),
    amount: Number(pago.amount),
    ...(reserva
      ? {
          reservation: {
            id: reserva.id,
            hotel_id: reserva.hotel_id,
            client_id: reserva.client_id,
            room_id: reserva.room_id,
            status: reserva.status,
          },
        }
      : {}),
  };
}

function obtenerPagoAutorizado(ctx: ContextoRutaDemo, id: number): DemoPaymentRow {
  const estado = ctx.almacen.obtenerEstado();
  const payment = estado.tables.payments.find((p) => p.id === id);
  const reserva = payment
    ? estado.tables.reservations.find((r) => r.id === payment.reservation_id) ?? null
    : null;

  if (!payment || !reserva || !puedeVerHotel(ctx, reserva.hotel_id)) {
    throw noEncontrado('Pago');
  }
  return payment;
}

export function getAllPayments(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const reservationId = leerIdOpcionalQuery(
    ctx.peticion.query['reservation_id'],
    validador,
    'reservation_id',
    'reservation_id inválido',
  );
  leerIdOpcionalQuery(ctx.peticion.query['hotel_id'], validador, 'hotel_id', 'El hotel es inválido');

  const statusRaw = textoNoVacioQuery(ctx.peticion.query['status']);
  let status: PaymentRecordStatus | undefined;
  if (statusRaw !== undefined) {
    if (statusRaw !== 'ACTIVE' && statusRaw !== 'CANCELLED') {
      validador.agregarError('status', 'El estado debe ser ACTIVE o CANCELLED');
    } else {
      status = statusRaw;
    }
  }
  const from = textoNoVacioQuery(ctx.peticion.query['from']);
  const to = textoNoVacioQuery(ctx.peticion.query['to']);
  validador.lanzarSiHayErrores();

  const filtroFecha = construirFiltroFechaHora(from, to);
  const estado = ctx.almacen.obtenerEstado();
  const hotelId = hotelActivo(ctx);

  const reservasHotel = new Set(
    estado.tables.reservations.filter((r) => r.hotel_id === hotelId).map((r) => r.id),
  );

  const payments = estado.tables.payments
    .filter((p) => {
      if (!reservasHotel.has(p.reservation_id)) return false;
      if (reservationId !== undefined && p.reservation_id !== reservationId) return false;
      if (status !== undefined && p.status !== status) return false;
      if (!cumpleFiltroFechaHora(p.payment_date, filtroFecha)) return false;
      return true;
    })
    .sort((a, b) => {
      const ta = Date.parse(a.payment_date);
      const tb = Date.parse(b.payment_date);
      if (tb !== ta) return tb - ta;
      return b.id - a.id;
    })
    .map((p) => serializarPago(p, estado));

  return { status: 200, body: payments };
}

export function getPaymentById(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const payment = obtenerPagoAutorizado(ctx, id);
  const estado = ctx.almacen.obtenerEstado();
  return { status: 200, body: serializarPago(payment, estado) };
}

export function createPayment(ctx: ContextoRutaDemo): RespuestaDemo {
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const reservationId = body['reservation_id'];
  if (typeof reservationId !== 'number' || !Number.isInteger(reservationId) || reservationId <= 0) {
    validador.agregarError('reservation_id', 'reservation_id debe ser un entero positivo');
  }

  const amount = body['amount'];
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    validador.agregarError('amount', 'Monto inválido');
  } else if (amount <= 0) {
    validador.agregarError('amount', 'El monto debe ser mayor a 0');
  }

  const method = body['method'];
  if (typeof method !== 'string' || !(METODOS_PAGO as readonly string[]).includes(method)) {
    validador.agregarError('method', 'Método de pago inválido');
  }

  const reference = leerTextoOpcionalNullable(body['reference'], validador, 'reference');
  const paymentDate = leerFechaHoraOpcional(body['payment_date'], validador, 'payment_date');
  validador.lanzarSiHayErrores();

  const reserva = obtenerReservaAutorizada(ctx, reservationId as number);
  if (reserva.status === 'CANCELLED') {
    throw conflicto('No se pueden registrar pagos para una reserva cancelada');
  }

  const monto = redondear(amount as number);
  if (monto <= 0) {
    throw solicitudInvalida('El monto debe ser mayor a 0', {
      amount: 'El monto debe ser mayor a 0',
    });
  }

  const estado = ctx.almacen.obtenerEstado();
  const montos = calcularMontosDeReserva(reserva, estado);
  if (monto > montos.balance) {
    throw conflicto(`El monto (${monto}) supera el saldo pendiente (${montos.balance})`);
  }

  const nuevo: DemoPaymentRow = {
    id: ctx.almacen.siguienteId('payments'),
    reservation_id: reserva.id,
    amount: monto,
    method: method as PaymentMethod,
    currency: 'COP',
    payment_date: paymentDate ?? new Date().toISOString(),
    reference: reference ?? null,
    status: 'ACTIVE',
  };
  estado.tables.payments.push(nuevo);
  ctx.almacen.guardar();

  return { status: 201, body: serializarPago(nuevo, estado) };
}

export function voidPayment(ctx: ContextoRutaDemo): RespuestaDemo {
  const id = leerIdParam(ctx.params['id']);
  const payment = obtenerPagoAutorizado(ctx, id);
  if (payment.status === 'CANCELLED') {
    throw conflicto('El pago ya fue anulado');
  }

  payment.status = 'CANCELLED';
  ctx.almacen.guardar();

  const estado = ctx.almacen.obtenerEstado();
  return { status: 200, body: serializarPago(payment, estado) };
}
