import { clonarJson } from '../almacen';
import { redondear } from '../dominio/reservas';
import { DemoReservationServiceRow, EstadoDemo, RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  asegurarObjeto,
  conflicto,
  leerIdParam,
  noEncontrado,
  obtenerReservaAutorizada,
} from './comun';

function serializarItemServicio(item: DemoReservationServiceRow, estado: EstadoDemo) {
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
}

export function getServicesByReservation(ctx: ContextoRutaDemo): RespuestaDemo {
  const reservationId = leerIdParam(ctx.params['id']);
  obtenerReservaAutorizada(ctx, reservationId);

  const estado = ctx.almacen.obtenerEstado();
  const items = estado.tables.reservation_services
    .filter((item) => item.reservation_id === reservationId && item.status === 'ACTIVE')
    .sort((a, b) => a.id - b.id)
    .map((item) => serializarItemServicio(item, estado));

  return { status: 200, body: items };
}

export function createReservationService(ctx: ContextoRutaDemo): RespuestaDemo {
  const reservationId = leerIdParam(ctx.params['id']);
  const body = asegurarObjeto(ctx.peticion.body);
  const validador = new ValidadorCampos();

  const serviceId = body['service_id'];
  if (typeof serviceId !== 'number' || !Number.isInteger(serviceId) || serviceId <= 0) {
    validador.agregarError('service_id', 'service_id debe ser un entero positivo');
  }
  const quantity = body['quantity'];
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
    validador.agregarError('quantity', 'La cantidad mínima es 1');
  }
  validador.lanzarSiHayErrores();

  const reserva = obtenerReservaAutorizada(ctx, reservationId);
  if (reserva.status === 'CANCELLED' || reserva.status === 'CHECKED_OUT') {
    throw conflicto(
      'No se pueden agregar servicios a una reserva cancelada o con check-out',
    );
  }

  const estado = ctx.almacen.obtenerEstado();
  const servicio = estado.tables.services.find((s) => s.id === serviceId);
  if (!servicio) {
    throw noEncontrado('Servicio');
  }
  if (servicio.status !== 'ACTIVE') {
    throw conflicto('El servicio no está activo');
  }

  const nuevo: DemoReservationServiceRow = {
    id: ctx.almacen.siguienteId('reservation_services'),
    reservation_id: reserva.id,
    service_id: serviceId as number,
    quantity: quantity as number,
    unit_price: redondear(Number(servicio.price)),
    status: 'ACTIVE',
  };
  estado.tables.reservation_services.push(nuevo);
  ctx.almacen.guardar();

  return { status: 201, body: serializarItemServicio(nuevo, estado) };
}

export function deleteReservationService(ctx: ContextoRutaDemo): RespuestaDemo {
  const reservationId = leerIdParam(ctx.params['id']);
  const itemId = leerIdParam(ctx.params['itemId'], 'itemId');

  const reserva = obtenerReservaAutorizada(ctx, reservationId);
  if (reserva.status === 'CANCELLED' || reserva.status === 'CHECKED_OUT') {
    throw conflicto(
      'No se pueden quitar servicios de una reserva cancelada o con check-out',
    );
  }

  const estado = ctx.almacen.obtenerEstado();
  const item = estado.tables.reservation_services.find(
    (it) => it.id === itemId && it.reservation_id === reserva.id && it.status === 'ACTIVE',
  );
  if (!item) {
    throw noEncontrado('Servicio de la reserva');
  }

  item.status = 'INACTIVE';
  ctx.almacen.guardar();
  return { status: 204, body: null };
}
