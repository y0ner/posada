import { AlmacenDemo, StorageDemo } from './almacen';
import { PERMISOS } from './dominio/permisos';
import { RespuestaTablero } from './dominio/tablero';
import { despacharPeticionDemo, listarRutasRegistradasDemo } from './enrutador';
import { crearSemillaMini } from './pruebas/semilla-mini';

function crearStorageMemoria(): StorageDemo {
  const mapa = new Map<string, string>();
  return {
    getItem: (clave) => mapa.get(clave) ?? null,
    setItem: (clave, valor) => {
      mapa.set(clave, valor);
    },
    removeItem: (clave) => {
      mapa.delete(clave);
    },
  };
}

function crearContextoPrueba() {
  const almacen = new AlmacenDemo({
    semilla: crearSemillaMini(),
    storage: crearStorageMemoria(),
    obtenerHoy: () => '2026-12-04',
  });

  const llamar = (
    method: string,
    path: string,
    opciones: {
      body?: unknown;
      query?: Record<string, string>;
      token?: string;
    } = {},
  ) =>
    despacharPeticionDemo(
      {
        method,
        path,
        query: opciones.query ?? {},
        body: opciones.body,
        headers: opciones.token ? { authorization: `Bearer ${opciones.token}` } : {},
      },
      {
        almacen,
        obtenerHoy: () => '2026-12-04',
      },
    );

  const loginComo = (email: string, password: string) => {
    const res = llamar('POST', '/api/auth/login', { body: { email, password } });
    expect(res.status).toBe(200);
    return res.body as {
      user: { id: number; hotel_id: number; roles: string[] };
      accessToken: string;
      refreshToken: string;
    };
  };

  return { almacen, llamar, loginComo };
}

describe('Enrutador API demo', () => {
  it('autentica, rota refreshToken en refresh, revoca en logout y protege rutas con 401/403', () => {
    const { llamar, loginComo } = crearContextoPrueba();

    expect(llamar('GET', '/api/health')).toEqual({ status: 200, body: { status: 'ok' } });
    expect(llamar('GET', '/api/hotels').status).toBe(401);

    const recepcion = loginComo('recepcion@posada.demo', 'demo-recepcion');
    expect(recepcion.accessToken.split('.').length).toBe(3);

    const meRes = llamar('GET', '/api/auth/me', { token: recepcion.accessToken });
    expect(meRes.status).toBe(200);

    // Recepción no puede crear hoteles (403)
    const hotelDenegado = llamar('POST', '/api/hotels', {
      token: recepcion.accessToken,
      body: { name: 'Otro', address: 'Dir', city: 'Bogotá', country: 'Colombia' },
    });
    expect(hotelDenegado.status).toBe(403);

    // Refresh rota el token e invalida el anterior
    const refreshRes = llamar('POST', '/api/auth/refresh', {
      body: { refreshToken: recepcion.refreshToken },
    });
    expect(refreshRes.status).toBe(200);
    const refreshBody = refreshRes.body as { accessToken: string; refreshToken: string };
    expect(refreshBody.refreshToken).not.toBe(recepcion.refreshToken);

    const reusoAnterior = llamar('POST', '/api/auth/refresh', {
      body: { refreshToken: recepcion.refreshToken },
    });
    expect(reusoAnterior.status).toBe(401);

    // Logout revoca el token vigente
    const logoutRes = llamar('POST', '/api/auth/logout', {
      token: refreshBody.accessToken,
      body: { refreshToken: refreshBody.refreshToken },
    });
    expect(logoutRes.status).toBe(204);
    expect(
      llamar('POST', '/api/auth/refresh', { body: { refreshToken: refreshBody.refreshToken } })
        .status,
    ).toBe(401);
  });

  it('cotiza en dos temporadas y bloquea doble reserva con 409 permitiendo salida igual a llegada', () => {
    const { llamar, loginComo } = crearContextoPrueba();
    const { accessToken } = loginComo('recepcion@posada.demo', 'demo-recepcion');

    // Cotización que cruza temporada media (2026-12-14) y temporada alta (2026-12-15)
    const cotizacion = llamar('GET', '/api/reservations/quote', {
      token: accessToken,
      query: {
        room_id: '2',
        start_date: '2026-12-14',
        end_date: '2026-12-16',
        number_of_guests: '2',
      },
    });
    expect(cotizacion.status).toBe(200);
    expect((cotizacion.body as { room_amount: number }).room_amount).toBe(552000);

    // Doble reserva en habitación 1 (ocupada 2026-12-04 a 2026-12-06) -> 409
    const conflictoRes = llamar('POST', '/api/reservations', {
      token: accessToken,
      body: {
        client_id: 1,
        room_id: 1,
        start_date: '2026-12-05',
        end_date: '2026-12-07',
        number_of_guests: 1,
      },
    });
    expect(conflictoRes.status).toBe(409);

    // Salida = llegada (2026-12-06 a 2026-12-08) sí está permitida
    const permitida = llamar('POST', '/api/reservations', {
      token: accessToken,
      body: {
        client_id: 1,
        room_id: 1,
        start_date: '2026-12-06',
        end_date: '2026-12-08',
        number_of_guests: 1,
      },
    });
    expect(permitida.status).toBe(201);
  });

  it('valida pago mayor que el saldo 409, check-out con saldo 409 y void sube el saldo', () => {
    const { llamar, loginComo } = crearContextoPrueba();
    const { accessToken } = loginComo('recepcion@posada.demo', 'demo-recepcion');

    // Reserva 3: room_amount 600000, pago activo 414000 -> saldo 186000
    const pagoExcesivo = llamar('POST', '/api/payments', {
      token: accessToken,
      body: {
        reservation_id: 3,
        amount: 200000,
        method: 'CARD',
      },
    });
    expect(pagoExcesivo.status).toBe(409);

    // Check-out con saldo pendiente -> 409
    const checkoutBloqueado = llamar('POST', '/api/reservations/3/check-out', {
      token: accessToken,
      body: {},
    });
    expect(checkoutBloqueado.status).toBe(409);
    expect((checkoutBloqueado.body as { error: string }).error).toContain('186000');

    // Anular pago 1 (414000) sube el saldo a 600000
    const voidRes = llamar('POST', '/api/payments/1/void', {
      token: accessToken,
    });
    expect(voidRes.status).toBe(200);

    const detalleTrasVoid = llamar('GET', '/api/reservations/3', {
      token: accessToken,
    });
    expect(detalleTrasVoid.status).toBe(200);
    expect((detalleTrasVoid.body as { balance: number }).balance).toBe(600000);

    // Pagar el total de 600000 permite hacer check-out
    const pagoTotal = llamar('POST', '/api/payments', {
      token: accessToken,
      body: {
        reservation_id: 3,
        amount: 600000,
        method: 'TRANSFER',
      },
    });
    expect(pagoTotal.status).toBe(201);

    const checkoutOk = llamar('POST', '/api/reservations/3/check-out', {
      token: accessToken,
      body: { observation: 'Sin novedades' },
    });
    expect(checkoutOk.status).toBe(201);
  });

  it('rechaza temporadas solapadas con 409 y devuelve errores de validacion 400 con fields', () => {
    const { llamar, loginComo } = crearContextoPrueba();
    const { accessToken } = loginComo('admin@posada.demo', 'demo-admin');

    const solapada = llamar('POST', '/api/seasons', {
      token: accessToken,
      body: {
        name: 'Cruce',
        start_date: '2026-12-14',
        end_date: '2026-12-20',
        price_multiplier: 1.2,
      },
    });
    expect(solapada.status).toBe(409);

    const invalida = llamar('POST', '/api/hotels', {
      token: accessToken,
      body: {
        name: '',
        address: 'Dir',
        city: 'Riohacha',
        country: 'Colombia',
        stars: 9,
      },
    });
    expect(invalida.status).toBe(400);
    const cuerpoInvalido = invalida.body as { error: string; fields?: Record<string, string> };
    expect(cuerpoInvalido.fields?.['name']).toBeDefined();
    expect(cuerpoInvalido.fields?.['stars']).toBeDefined();
  });

  it('calcula el tablero del dia con llegadas, salidas, en casa, ingresos y alerta de saldo', () => {
    const { llamar, loginComo } = crearContextoPrueba();
    const { accessToken } = loginComo('recepcion@posada.demo', 'demo-recepcion');

    const res = llamar('GET', '/api/dashboard', {
      token: accessToken,
      query: { date: '2026-12-04' },
    });
    expect(res.status).toBe(200);
    const tablero = res.body as RespuestaTablero;

    expect(tablero.date).toBe('2026-12-04');
    expect(tablero.rooms_total).toBe(4);
    expect(tablero.occupied).toBe(2);
    expect(tablero.out_of_service).toBe(1);
    expect(tablero.occupancy_rate).toBe(0.5);

    expect(tablero.arrivals.map((r) => r.id)).toEqual([1]);
    expect(tablero.departures.map((r) => r.id)).toEqual([3]);
    expect(tablero.in_house.map((r) => r.id)).toEqual([2]);

    expect(tablero.revenue).toEqual({
      month: 414000,
      previous_month: 500000,
      by_method: { CASH: 414000, CARD: 0, TRANSFER: 0 },
    });
    expect(tablero.upcoming.length).toBe(7);
    expect(tablero.alerts).toEqual([
      {
        type: 'DEPARTURE_WITH_BALANCE',
        reservation_id: 3,
        room_number: '304',
        guest: 'Kevin Andrés Iguarán',
        balance: 186000,
      },
    ]);
  });

  it('reiniciar el almacen restaura los datos iniciales tras mutaciones por API', () => {
    const { almacen, llamar, loginComo } = crearContextoPrueba();
    const { accessToken } = loginComo('recepcion@posada.demo', 'demo-recepcion');

    const creado = llamar('POST', '/api/clients', {
      token: accessToken,
      body: {
        first_name: 'Nuevo',
        last_name: 'Huésped',
        document: '555666777',
      },
    });
    expect(creado.status).toBe(201);
    expect((llamar('GET', '/api/clients', { token: accessToken }).body as unknown[]).length).toBe(3);

    almacen.reiniciar();
    expect((llamar('GET', '/api/clients', { token: accessToken }).body as unknown[]).length).toBe(2);
  });

  it('recalcula estancia al editar reserva conservando servicios y completa check-in, check-out y cancelacion', () => {
    const { llamar, loginComo } = crearContextoPrueba();
    const { accessToken } = loginComo('recepcion@posada.demo', 'demo-recepcion');

    // Agrega un servicio a la reserva 1 (habitación 101, 2026-12-04 a 2026-12-06, room_amount 360000)
    const srvRes = llamar('POST', '/api/reservations/1/services', {
      token: accessToken,
      body: { service_id: 1, quantity: 2 },
    });
    expect(srvRes.status).toBe(201);

    // Edita la reserva 1 para extender 1 noche (2026-12-04 a 2026-12-07 -> 3 noches x 180000 = 540000)
    const editRes = llamar('PATCH', '/api/reservations/1', {
      token: accessToken,
      body: { end_date: '2026-12-07' },
    });
    expect(editRes.status).toBe(200);
    const editBody = editRes.body as {
      room_amount: number;
      services_amount: number;
      total_amount: number;
    };
    expect(editBody.room_amount).toBe(540000);
    expect(editBody.services_amount).toBe(50000);
    expect(editBody.total_amount).toBe(590000);

    // Check-in de la reserva 1 y consulta de /api/checkins
    const ciRes = llamar('POST', '/api/reservations/1/check-in', {
      token: accessToken,
      body: { observation: 'Llave entregada' },
    });
    expect(ciRes.status).toBe(201);
    expect((llamar('GET', '/api/checkins', { token: accessToken }).body as unknown[]).length).toBe(3);

    // Cancelar reserva 3 falla con 409 porque está en CHECKED_IN; probar cancelación 409 por pago activo en reserva PENDING
    const nuevaRes = llamar('POST', '/api/reservations', {
      token: accessToken,
      body: {
        client_id: 1,
        room_id: 3,
        start_date: '2026-12-10',
        end_date: '2026-12-12',
        number_of_guests: 1,
      },
    });
    expect(nuevaRes.status).toBe(201);
    const nuevaId = (nuevaRes.body as { id: number }).id;

    const abonoRes = llamar('POST', '/api/payments', {
      token: accessToken,
      body: { reservation_id: nuevaId, amount: 100000, method: 'CASH' },
    });
    expect(abonoRes.status).toBe(201);

    const cancelBloqueada = llamar('POST', `/api/reservations/${nuevaId}/cancel`, {
      token: accessToken,
    });
    expect(cancelBloqueada.status).toBe(409);
  });

  it('registra todas las rutas protegidas de PERMISOS mas las tres rutas publicas', () => {
    const publicas = new Set(['GET /api/health', 'POST /api/auth/login', 'POST /api/auth/refresh']);
    const registradas = new Set(
      listarRutasRegistradasDemo().map((r) => `${r.method} ${r.pattern}`),
    );

    for (const rutaPublica of publicas) {
      expect(registradas.has(rutaPublica)).toBe(true);
    }
    for (const clave of Object.keys(PERMISOS)) {
      expect(registradas.has(clave)).toBe(true);
    }
    for (const clave of registradas) {
      if (!publicas.has(clave)) {
        expect(PERMISOS[clave]).toBeDefined();
      }
    }
  });
});
