import { AlmacenDemo, obtenerAlmacenDemo } from './almacen';
import { puedeAcceder } from './dominio/permisos';
import * as authRutas from './rutas/auth';
import * as clientsRutas from './rutas/clients';
import { ContextoRutaDemo, HttpDemoError, noAutorizado, prohibido } from './rutas/comun';
import * as dashboardRutas from './rutas/dashboard';
import * as estanciasRutas from './rutas/estancias';
import * as hotelsRutas from './rutas/hotels';
import * as paymentsRutas from './rutas/payments';
import * as ratesRutas from './rutas/rates';
import * as reservationServicesRutas from './rutas/reservation-services';
import * as reservationsRutas from './rutas/reservations';
import * as roomTypesRutas from './rutas/room-types';
import * as roomsRutas from './rutas/rooms';
import * as seasonsRutas from './rutas/seasons';
import * as servicesRutas from './rutas/services';
import * as usersRutas from './rutas/users';
import { PeticionDemo, RespuestaDemo, UsuarioSesionDemo } from './tipos';

type ManejadorRutaDemo = (ctx: ContextoRutaDemo) => RespuestaDemo;

interface DefinicionRutaDemo {
  method: string;
  pattern: string;
  segmentos: string[];
  publica: boolean;
  handler: ManejadorRutaDemo;
}

function definirRuta(
  method: string,
  pattern: string,
  handler: ManejadorRutaDemo,
  publica = false,
): DefinicionRutaDemo {
  return {
    method: method.toUpperCase(),
    pattern,
    segmentos: pattern.split('/').filter(Boolean),
    publica,
    handler,
  };
}

const RUTAS_DEMO: readonly DefinicionRutaDemo[] = [
  // Salud y autenticación
  definirRuta('GET', '/api/health', () => authRutas.health(), true),
  definirRuta('POST', '/api/auth/login', authRutas.login, true),
  definirRuta('POST', '/api/auth/refresh', authRutas.refresh, true),
  definirRuta('POST', '/api/auth/logout', authRutas.logout),
  definirRuta('GET', '/api/auth/me', authRutas.me),

  // Usuarios y roles
  definirRuta('GET', '/api/roles', usersRutas.getAllRoles),
  definirRuta('GET', '/api/users', usersRutas.getAllUsers),
  definirRuta('GET', '/api/users/:id', usersRutas.getUserById),
  definirRuta('POST', '/api/users', usersRutas.createUser),
  definirRuta('PATCH', '/api/users/:id', usersRutas.updateUser),
  definirRuta('DELETE', '/api/users/:id', usersRutas.deleteUser),

  // Hoteles
  definirRuta('GET', '/api/hotels', hotelsRutas.getAllHotels),
  definirRuta('GET', '/api/hotels/:id', hotelsRutas.getHotelById),
  definirRuta('POST', '/api/hotels', hotelsRutas.createHotel),
  definirRuta('PATCH', '/api/hotels/:id', hotelsRutas.updateHotel),
  definirRuta('DELETE', '/api/hotels/:id', hotelsRutas.deleteHotel),

  // Tipos de habitación
  definirRuta('GET', '/api/room-types', roomTypesRutas.getAllRoomTypes),
  definirRuta('GET', '/api/room-types/:id', roomTypesRutas.getRoomTypeById),
  definirRuta('POST', '/api/room-types', roomTypesRutas.createRoomType),
  definirRuta('PATCH', '/api/room-types/:id', roomTypesRutas.updateRoomType),
  definirRuta('DELETE', '/api/room-types/:id', roomTypesRutas.deleteRoomType),

  // Habitaciones
  definirRuta('GET', '/api/rooms', roomsRutas.getAllRooms),
  definirRuta('GET', '/api/rooms/:id', roomsRutas.getRoomById),
  definirRuta('POST', '/api/rooms', roomsRutas.createRoom),
  definirRuta('PATCH', '/api/rooms/:id', roomsRutas.updateRoom),
  definirRuta('DELETE', '/api/rooms/:id', roomsRutas.deleteRoom),

  // Temporadas
  definirRuta('GET', '/api/seasons', seasonsRutas.getAllSeasons),
  definirRuta('GET', '/api/seasons/:id', seasonsRutas.getSeasonById),
  definirRuta('POST', '/api/seasons', seasonsRutas.createSeason),
  definirRuta('PATCH', '/api/seasons/:id', seasonsRutas.updateSeason),
  definirRuta('DELETE', '/api/seasons/:id', seasonsRutas.deleteSeason),

  // Tarifas
  definirRuta('GET', '/api/rates', ratesRutas.getAllRates),
  definirRuta('GET', '/api/rates/:id', ratesRutas.getRateById),
  definirRuta('POST', '/api/rates', ratesRutas.createRate),
  definirRuta('PATCH', '/api/rates/:id', ratesRutas.updateRate),
  definirRuta('DELETE', '/api/rates/:id', ratesRutas.deleteRate),

  // Servicios
  definirRuta('GET', '/api/services', servicesRutas.getAllServices),
  definirRuta('GET', '/api/services/:id', servicesRutas.getServiceById),
  definirRuta('POST', '/api/services', servicesRutas.createService),
  definirRuta('PATCH', '/api/services/:id', servicesRutas.updateService),
  definirRuta('DELETE', '/api/services/:id', servicesRutas.deleteService),

  // Clientes
  definirRuta('GET', '/api/clients', clientsRutas.getAllClients),
  definirRuta('GET', '/api/clients/:id', clientsRutas.getClientById),
  definirRuta('POST', '/api/clients', clientsRutas.createClient),
  definirRuta('PATCH', '/api/clients/:id', clientsRutas.updateClient),
  definirRuta('DELETE', '/api/clients/:id', clientsRutas.deleteClient),

  // Reservas (rutas literales antes de /:id)
  definirRuta('GET', '/api/reservations', reservationsRutas.getAllReservations),
  definirRuta('GET', '/api/reservations/quote', reservationsRutas.quoteReservation),
  definirRuta('GET', '/api/reservations/availability', reservationsRutas.checkAvailability),
  definirRuta('GET', '/api/reservations/:id', reservationsRutas.getReservationById),
  definirRuta('POST', '/api/reservations', reservationsRutas.createReservation),
  definirRuta('PATCH', '/api/reservations/:id', reservationsRutas.updateReservation),
  definirRuta('POST', '/api/reservations/:id/confirm', reservationsRutas.confirmReservation),
  definirRuta('POST', '/api/reservations/:id/cancel', reservationsRutas.cancelReservation),
  definirRuta('POST', '/api/reservations/:id/check-in', reservationsRutas.checkInReservation),
  definirRuta('POST', '/api/reservations/:id/check-out', reservationsRutas.checkOutReservation),

  // Servicios de reserva
  definirRuta(
    'GET',
    '/api/reservations/:id/services',
    reservationServicesRutas.getServicesByReservation,
  ),
  definirRuta(
    'POST',
    '/api/reservations/:id/services',
    reservationServicesRutas.createReservationService,
  ),
  definirRuta(
    'DELETE',
    '/api/reservations/:id/services/:itemId',
    reservationServicesRutas.deleteReservationService,
  ),

  // Check-ins y check-outs
  definirRuta('GET', '/api/checkins', estanciasRutas.getAllCheckins),
  definirRuta('GET', '/api/checkouts', estanciasRutas.getAllCheckouts),

  // Pagos
  definirRuta('GET', '/api/payments', paymentsRutas.getAllPayments),
  definirRuta('GET', '/api/payments/:id', paymentsRutas.getPaymentById),
  definirRuta('POST', '/api/payments', paymentsRutas.createPayment),
  definirRuta('POST', '/api/payments/:id/void', paymentsRutas.voidPayment),

  // Tablero del día
  definirRuta('GET', '/api/dashboard', dashboardRutas.getDashboard),
];

function normalizarRuta(path: string): string {
  const sinQuery = path.split('?')[0] ?? path;
  if (sinQuery.length > 1 && sinQuery.endsWith('/')) {
    return sinQuery.slice(0, -1);
  }
  return sinQuery;
}

function coincidirRuta(
  method: string,
  path: string,
): { ruta: DefinicionRutaDemo; params: Record<string, string> } | null {
  const metodoUpper = method.toUpperCase();
  const rutaNormalizada = normalizarRuta(path);
  const segmentosPath = rutaNormalizada.split('/').filter(Boolean);

  for (const ruta of RUTAS_DEMO) {
    if (ruta.method !== metodoUpper) continue;
    if (ruta.segmentos.length !== segmentosPath.length) continue;

    const params: Record<string, string> = {};
    let coincide = true;
    for (let i = 0; i < ruta.segmentos.length; i++) {
      const esperado = ruta.segmentos[i];
      const actual = segmentosPath[i];
      if (esperado.startsWith(':')) {
        params[esperado.slice(1)] = decodeURIComponent(actual);
      } else if (esperado !== actual) {
        coincide = false;
        break;
      }
    }

    if (coincide) {
      return { ruta, params };
    }
  }

  return null;
}

function extraerBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(headerValue.trim());
  return match ? match[1] : null;
}

function autenticarYAutorizar(
  almacen: AlmacenDemo,
  peticion: PeticionDemo,
  ruta: DefinicionRutaDemo,
): UsuarioSesionDemo {
  const headerAuth = peticion.headers['authorization'];
  const token = extraerBearerToken(headerAuth);
  if (!token) {
    throw noAutorizado('Sesión requerida');
  }

  const { id } = authRutas.verificarAccessTokenDemo(token);
  const estado = almacen.obtenerEstado();
  const user = estado.tables.users.find((u) => u.id === id && u.status === 'ACTIVE');
  if (!user) {
    throw noAutorizado('Usuario no encontrado o inactivo');
  }

  if (!puedeAcceder(user.roles, peticion.method, ruta.pattern)) {
    throw prohibido();
  }

  return {
    id: user.id,
    hotel_id: user.hotel_id,
    roles: [...user.roles],
  };
}

export interface OpcionesEnrutadorDemo {
  almacen?: AlmacenDemo;
  obtenerHoy?: () => string | Date;
}

/** Atiende una petición `/api/*` simulada con autenticación, permisos, validaciones y errores HTTP. */
export function despacharPeticionDemo(
  peticion: PeticionDemo,
  opciones: OpcionesEnrutadorDemo = {},
): RespuestaDemo {
  const almacen = opciones.almacen ?? obtenerAlmacenDemo();

  try {
    const coincidencia = coincidirRuta(peticion.method, peticion.path);
    if (!coincidencia) {
      return { status: 404, body: { error: 'Ruta no encontrada' } };
    }

    const sesion = coincidencia.ruta.publica
      ? null
      : autenticarYAutorizar(almacen, peticion, coincidencia.ruta);

    return coincidencia.ruta.handler({
      almacen,
      peticion,
      params: coincidencia.params,
      sesion,
      obtenerHoy: opciones.obtenerHoy,
    });
  } catch (error) {
    if (error instanceof HttpDemoError) {
      return {
        status: error.status,
        body:
          error.fields !== undefined
            ? { error: error.message, fields: error.fields }
            : { error: error.message },
      };
    }

    return {
      status: 500,
      body: { error: 'Error interno del servidor' },
    };
  }
}

/** Lista de rutas registradas para verificación y documentación. */
export function listarRutasRegistradasDemo(): Array<{ method: string; pattern: string }> {
  return RUTAS_DEMO.map((r) => ({ method: r.method, pattern: r.pattern }));
}
