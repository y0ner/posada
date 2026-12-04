import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { environment } from '../../../environments/environment';
import { formatDateOnly } from '../../core/utils/fecha';
import { RoomResponseI } from '../../models/Room';
import { HoyPage } from './hoy.page';
import { ReservaTableroResumen, RespuestaTablero } from './tablero.api';
import { agruparGanchosPorPiso, calcularEstadoGancho } from './tablero.logica';

function crearHabitacion(overrides: Partial<RoomResponseI> & { id: number; number: number; floor: number }): RoomResponseI {
  return {
    id: overrides.id,
    number: overrides.number,
    floor: overrides.floor,
    capacity: overrides.capacity ?? 2,
    description: overrides.description ?? 'Habitación estándar',
    base_price: overrides.base_price ?? 180000,
    available: overrides.available ?? true,
    hotel_id: overrides.hotel_id ?? 1,
    roomtype_id: overrides.roomtype_id ?? 1,
    status: overrides.status ?? 'ACTIVE',
    roomtype: overrides.roomtype ?? {
      id: 1,
      name: 'Sencilla',
      description: 'Sencilla',
      max_people: 2,
      includes_breakfast: false,
      status: 'ACTIVE'
    }
  };
}

function crearReservaResumen(
  overrides: Partial<ReservaTableroResumen> & { id: number; roomId: number; roomNumber: number; floor: number }
): ReservaTableroResumen {
  return {
    id: overrides.id,
    room: overrides.room ?? {
      id: overrides.roomId,
      number: overrides.roomNumber,
      floor: overrides.floor,
      roomtype: { name: 'Sencilla' }
    },
    client: overrides.client ?? {
      id: 10,
      first_name: 'Mariana',
      last_name: 'Pacheco'
    },
    start_date: overrides.start_date ?? '2026-12-04',
    end_date: overrides.end_date ?? '2026-12-07',
    nights: overrides.nights ?? 3,
    number_of_guests: overrides.number_of_guests ?? 2,
    status: overrides.status ?? 'CONFIRMED',
    total_amount: overrides.total_amount ?? 540000,
    balance: overrides.balance ?? 0,
    payment_status: overrides.payment_status ?? 'PAID'
  };
}

function crearTableroEjemplo(overrides: Partial<RespuestaTablero> = {}): RespuestaTablero {
  return {
    date: '2026-12-04',
    rooms_total: 5,
    occupied: 3,
    out_of_service: 1,
    occupancy_rate: 0.6,
    arrivals: [
      crearReservaResumen({
        id: 201,
        roomId: 2,
        roomNumber: 102,
        floor: 1,
        status: 'CONFIRMED',
        client: { id: 11, first_name: 'Mariana', last_name: 'Pacheco' },
        balance: 0,
        payment_status: 'PAID'
      })
    ],
    departures: [
      crearReservaResumen({
        id: 202,
        roomId: 4,
        roomNumber: 104,
        floor: 1,
        start_date: '2026-12-01',
        end_date: '2026-12-04',
        status: 'CHECKED_IN',
        client: { id: 12, first_name: 'Sofía', last_name: 'Arregocés' },
        balance: 0,
        payment_status: 'PAID'
      }),
      crearReservaResumen({
        id: 203,
        roomId: 5,
        roomNumber: 201,
        floor: 2,
        start_date: '2026-12-02',
        end_date: '2026-12-04',
        status: 'CHECKED_IN',
        client: { id: 13, first_name: 'Kevin', last_name: 'Iguarán' },
        balance: 186000,
        payment_status: 'PARTIAL',
        room: { id: 5, number: 201, floor: 2, roomtype: { name: 'Doble' } }
      })
    ],
    in_house: [
      crearReservaResumen({
        id: 204,
        roomId: 3,
        roomNumber: 103,
        floor: 1,
        start_date: '2026-12-01',
        end_date: '2026-12-06',
        nights: 5,
        status: 'CHECKED_IN',
        client: { id: 14, first_name: 'Luis', last_name: 'Brito' },
        balance: 0,
        payment_status: 'PAID'
      })
    ],
    revenue: {
      month: 18640000,
      previous_month: 61230000,
      by_method: {
        CASH: 5000000,
        CARD: 8200000,
        TRANSFER: 5440000
      }
    },
    upcoming: [
      { date: '2026-12-05', arrivals: 3, departures: 2 },
      { date: '2026-12-06', arrivals: 1, departures: 4 }
    ],
    alerts: [
      {
        type: 'DEPARTURE_WITH_BALANCE',
        reservation_id: 203,
        room_number: '201',
        guest: 'Kevin Iguarán',
        balance: 186000
      }
    ],
    ...overrides
  };
}

describe('Lógica del tablero Hoy', () => {
  it('calcula correctamente los cinco estados del llavero (libre, llega, ocupada, sale, fuera)', () => {
    const habLibre = crearHabitacion({ id: 1, number: 101, floor: 1 });
    const habLlega = crearHabitacion({ id: 2, number: 102, floor: 1 });
    const habOcupada = crearHabitacion({ id: 3, number: 103, floor: 1 });
    const habSaleSinSaldo = crearHabitacion({ id: 4, number: 104, floor: 1 });
    const habSaleConSaldo = crearHabitacion({
      id: 5,
      number: 201,
      floor: 2,
      roomtype: { id: 2, name: 'Doble', description: '', max_people: 3, includes_breakfast: false, status: 'ACTIVE' }
    });
    const habFuera = crearHabitacion({ id: 6, number: 202, floor: 2, available: false });

    const tablero = crearTableroEjemplo();

    const gLibre = calcularEstadoGancho(habLibre, tablero);
    expect(gLibre.estado).toBe('libre');
    expect(gLibre.ruta).toEqual(['/reservas/nueva']);
    expect(gLibre.queryParams).toEqual({ habitacion: 1, desde: '2026-12-04' });

    const gLlega = calcularEstadoGancho(habLlega, tablero);
    expect(gLlega.estado).toBe('llega');
    expect(gLlega.etiqueta).toBe('Pacheco');
    expect(gLlega.ruta).toEqual(['/reservas', '201']);

    const gOcupada = calcularEstadoGancho(habOcupada, tablero);
    expect(gOcupada.estado).toBe('ocupada');
    expect(gOcupada.etiqueta).toBe('Brito');
    expect(gOcupada.subtitulo).toBe('En casa → 6 dic');

    const gSale = calcularEstadoGancho(habSaleSinSaldo, tablero);
    expect(gSale.estado).toBe('sale');
    expect(gSale.alerta).toBeFalse();
    expect(gSale.subtitulo).toBe('Sale hoy');

    const gSaleAlerta = calcularEstadoGancho(habSaleConSaldo, tablero);
    expect(gSaleAlerta.estado).toBe('sale');
    expect(gSaleAlerta.alerta).toBeTrue();
    expect(gSaleAlerta.subtitulo).toContain('Saldo $');
    expect(gSaleAlerta.subtitulo).toContain('186.000');

    const gFuera = calcularEstadoGancho(habFuera, tablero);
    expect(gFuera.estado).toBe('fuera');
    expect(gFuera.etiqueta).toBe('Fuera serv.');
    expect(gFuera.ruta).toEqual(['/habitaciones', '6']);
  });

  it('pasa de sale a llega cuando la salida ya hizo CHECKED_OUT y hay llegada el mismo día', () => {
    const hab104 = crearHabitacion({ id: 4, number: 104, floor: 1 });
    const tablero = crearTableroEjemplo({
      departures: [
        crearReservaResumen({
          id: 202,
          roomId: 4,
          roomNumber: 104,
          floor: 1,
          status: 'CHECKED_OUT',
          client: { id: 12, first_name: 'Sofía', last_name: 'Arregocés' }
        })
      ],
      arrivals: [
        crearReservaResumen({
          id: 210,
          roomId: 4,
          roomNumber: 104,
          floor: 1,
          status: 'CONFIRMED',
          client: { id: 19, first_name: 'Rafael', last_name: 'Epiayú' }
        })
      ]
    });

    const gancho = calcularEstadoGancho(hab104, tablero);
    expect(gancho.estado).toBe('llega');
    expect(gancho.etiqueta).toBe('Epiayú');
    expect(gancho.ruta).toEqual(['/reservas', '210']);
  });

  it('agrupa las habitaciones activas por piso y construye el resumen de cada piso', () => {
    const habitaciones: RoomResponseI[] = [
      crearHabitacion({ id: 5, number: 201, floor: 2 }),
      crearHabitacion({ id: 1, number: 101, floor: 1 }),
      crearHabitacion({ id: 3, number: 103, floor: 1 }),
      crearHabitacion({ id: 2, number: 102, floor: 1 }),
      crearHabitacion({ id: 4, number: 104, floor: 1 }),
      crearHabitacion({ id: 6, number: 202, floor: 2, available: false }),
      crearHabitacion({ id: 7, number: 301, floor: 3, status: 'INACTIVE' })
    ];

    const pisos = agruparGanchosPorPiso(habitaciones, crearTableroEjemplo());
    expect(pisos.length).toBe(2);
    expect(pisos[0].piso).toBe('1');
    expect(pisos[0].rango).toBe('101–104');
    expect(pisos[0].resumen).toBe('1 libre · 1 llega · 1 sale · 1 en casa');
    expect(pisos[0].ganchos.map((g) => g.numero)).toEqual(['101', '102', '103', '104']);

    expect(pisos[1].piso).toBe('2');
    expect(pisos[1].rango).toBe('201–202');
    expect(pisos[1].resumen).toBe('1 sale · 1 fuera de servicio');
  });
});

describe('HoyPage', () => {
  let httpTesting: HttpTestingController;
  let confirmationService: ConfirmationService;
  let messageService: MessageService;

  const habitacionesBase: RoomResponseI[] = [
    crearHabitacion({ id: 1, number: 101, floor: 1 }),
    crearHabitacion({ id: 2, number: 102, floor: 1 }),
    crearHabitacion({ id: 3, number: 103, floor: 1 }),
    crearHabitacion({ id: 4, number: 104, floor: 1 }),
    crearHabitacion({
      id: 5,
      number: 201,
      floor: 2,
      roomtype: { id: 2, name: 'Doble', description: '', max_people: 3, includes_breakfast: false, status: 'ACTIVE' }
    })
  ];

  function montar(tablero = crearTableroEjemplo(), habitaciones = habitacionesBase) {
    TestBed.configureTestingModule({
      imports: [HoyPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        ConfirmationService,
        MessageService
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    confirmationService = TestBed.inject(ConfirmationService);
    messageService = TestBed.inject(MessageService);

    const fixture = TestBed.createComponent(HoyPage);
    fixture.detectChanges();

    responderCargaInicial(tablero, habitaciones);
    fixture.detectChanges();
    return fixture;
  }

  function responderCargaInicial(
    tablero: RespuestaTablero,
    habitaciones: RoomResponseI[],
    fecha = formatDateOnly(new Date())
  ) {
    const reqDashboard = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/dashboard` && r.params.get('date') === fecha
    );
    expect(reqDashboard.request.method).toBe('GET');
    reqDashboard.flush(tablero);

    const reqRooms = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/rooms` && r.params.get('status') === 'ACTIVE'
    );
    expect(reqRooms.request.method).toBe('GET');
    reqRooms.flush(habitaciones);
  }

  afterEach(() => {
    httpTesting.verify();
  });

  it('carga el tablero del día, muestra alertas arriba de salidas y diferencia Cobrar vs Check-out según saldo', () => {
    const fixture = montar();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.textContent).toContain('3 / 5');
    expect(host.textContent).toContain('ocupadas (60 %)');
    expect(host.textContent).toContain('Salidas con saldo pendiente');
    expect(host.textContent).toContain('Kevin Iguarán');

    const panelSalidas = host.querySelector('.hoy-bloque--salidas') as HTMLElement;
    const filasSalida = Array.from(panelSalidas.querySelectorAll('.lista-fila'));
    expect(filasSalida.length).toBe(2);

    // Habitación 104 tiene saldo 0 -> botón Check-out
    expect(filasSalida[0].textContent).toContain('Sofía Arregocés');
    expect(filasSalida[0].querySelector('button')?.textContent?.trim()).toBe('Check-out');

    // Habitación 201 tiene saldo 186000 -> enlace Cobrar hacia /reservas/203?accion=cobrar
    expect(filasSalida[1].textContent).toContain('Kevin Iguarán');
    const enlaceCobrar = filasSalida[1].querySelector('a.btn--alerta') as HTMLAnchorElement;
    expect(enlaceCobrar).not.toBeNull();
    expect(enlaceCobrar.textContent).toContain('Cobrar');
    expect(enlaceCobrar.getAttribute('href')).toContain('/reservas/203');
    expect(enlaceCobrar.getAttribute('href')).toContain('accion=cobrar');
  });

  it('confirma y llama a ReservationService.checkIn al pulsar Check-in en Llegadas', () => {
    const fixture = montar();
    const host = fixture.nativeElement as HTMLElement;

    const confirmSpy = spyOn(confirmationService, 'confirm').and.callFake((cfg: Confirmation) => {
      cfg.accept?.();
      return confirmationService;
    });
    const toastSpy = spyOn(messageService, 'add');

    const panelLlegadas = host.querySelector('.hoy-bloque--llegadas') as HTMLElement;
    const botonCheckIn = panelLlegadas.querySelector('button') as HTMLButtonElement;
    expect(botonCheckIn.textContent?.trim()).toBe('Check-in');

    botonCheckIn.click();
    expect(confirmSpy).toHaveBeenCalled();

    const reqCheckIn = httpTesting.expectOne(`${environment.apiUrl}/reservations/201/check-in`);
    expect(reqCheckIn.request.method).toBe('POST');
    expect(reqCheckIn.request.body).toEqual({});
    reqCheckIn.flush({
      id: 1,
      reservation_id: 201,
      time: '2026-12-04T14:00:00.000Z',
      observation: null
    });

    // ReservationService.checkIn dispara un refresh() en segundo plano
    const reqRefresh = httpTesting.match(`${environment.apiUrl}/reservations`);
    for (const r of reqRefresh) {
      r.flush([]);
    }

    // Luego HoyPage recarga tablero y habitaciones
    responderCargaInicial(crearTableroEjemplo(), habitacionesBase);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({ severity: 'success', summary: 'Check-in registrado' })
    );
  });

  it('confirma y llama a checkOut al pulsar Check-out en una salida sin saldo', () => {
    const fixture = montar();
    const host = fixture.nativeElement as HTMLElement;

    const confirmSpy = spyOn(confirmationService, 'confirm').and.callFake((cfg: Confirmation) => {
      cfg.accept?.();
      return confirmationService;
    });
    const toastSpy = spyOn(messageService, 'add');

    const panelSalidas = host.querySelector('.hoy-bloque--salidas') as HTMLElement;
    const botonCheckOut = panelSalidas.querySelector('button') as HTMLButtonElement;
    expect(botonCheckOut.textContent?.trim()).toBe('Check-out');

    botonCheckOut.click();
    expect(confirmSpy).toHaveBeenCalled();

    const reqCheckOut = httpTesting.expectOne(`${environment.apiUrl}/reservations/202/check-out`);
    expect(reqCheckOut.request.method).toBe('POST');
    expect(reqCheckOut.request.body).toEqual({});
    reqCheckOut.flush({
      id: 1,
      reservation_id: 202,
      time: '2026-12-04T11:00:00.000Z',
      observation: null
    });

    const reqRefresh = httpTesting.match(`${environment.apiUrl}/reservations`);
    for (const r of reqRefresh) {
      r.flush([]);
    }

    responderCargaInicial(crearTableroEjemplo(), habitacionesBase);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({ severity: 'success', summary: 'Check-out registrado' })
    );
  });

  it('cambia la fecha del selector y vuelve a consultar /api/dashboard', () => {
    const fixture = montar();
    const host = fixture.nativeElement as HTMLElement;

    const inputFecha = host.querySelector('#hoy-fecha-selector') as HTMLInputElement;
    inputFecha.value = '2026-12-10';
    inputFecha.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    responderCargaInicial(crearTableroEjemplo({ date: '2026-12-10' }), habitacionesBase, '2026-12-10');
    fixture.detectChanges();

    expect(host.querySelector('.hoy-fecha-control button')?.textContent?.trim()).toBe('Hoy');
  });

  it('muestra el mensaje de error del servidor cuando falla la carga inicial', () => {
    TestBed.configureTestingModule({
      imports: [HoyPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        ConfirmationService,
        MessageService
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HoyPage);
    fixture.detectChanges();

    const reqDashboard = httpTesting.expectOne((r) => r.url === `${environment.apiUrl}/dashboard`);
    reqDashboard.flush(
      { error: 'Error consultando el tablero' },
      { status: 500, statusText: 'Server Error' }
    );
    const reqsRooms = httpTesting.match((r) => r.url === `${environment.apiUrl}/rooms`);
    expect(reqsRooms.length).toBe(1);
    for (const req of reqsRooms) {
      if (!req.cancelled) {
        req.flush([]);
      }
    }

    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Error consultando el tablero');
  });
});
