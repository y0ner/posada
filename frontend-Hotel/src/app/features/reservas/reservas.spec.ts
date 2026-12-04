import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ReservationQuoteResponseI, ReservationResponseI } from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import { SeasonResponseI } from '../../models/Season';
import { ServiceResponseI } from '../../models/Service';
import { PosadaPreset } from '../../tema/posada.preset';
import { ReservaDetallePage } from './reserva-detalle.page';
import { ReservaFormularioPage } from './reserva-formulario.page';
import {
  construirAgendaMovil,
  construirBandasTemporada,
  construirDesgloseNoches,
  construirDiasGantt,
  construirFilasGantt
} from './reservas.gantt';
import { ReservasPage } from './reservas.page';

const HABITACIONES_PRUEBA: RoomResponseI[] = [
  {
    id: 101,
    number: 101,
    floor: 1,
    capacity: 2,
    description: 'Habitación sencilla',
    base_price: 180000,
    available: true,
    hotel_id: 1,
    roomtype_id: 1,
    status: 'ACTIVE',
    roomtype: { id: 1, name: 'Sencilla', description: '', max_people: 2, includes_breakfast: true, status: 'ACTIVE' }
  },
  {
    id: 205,
    number: 205,
    floor: 2,
    capacity: 4,
    description: 'Habitación familiar',
    base_price: 320000,
    available: true,
    hotel_id: 1,
    roomtype_id: 3,
    status: 'ACTIVE',
    roomtype: { id: 3, name: 'Familiar', description: '', max_people: 4, includes_breakfast: true, status: 'ACTIVE' }
  }
];

const TEMPORADAS_PRUEBA: SeasonResponseI[] = [
  {
    id: 10,
    name: 'Temporada alta de fin de año',
    start_date: '2026-12-15',
    end_date: '2026-12-31',
    price_multiplier: 1.3,
    hotel_id: 1,
    status: 'ACTIVE'
  }
];

function crearReservaBase(parcial: Partial<ReservationResponseI> = {}): ReservationResponseI {
  return {
    id: 2041,
    reservation_date: '2026-12-01T10:00:00.000Z',
    start_date: '2026-12-12',
    end_date: '2026-12-17',
    number_of_guests: 3,
    client_id: 7,
    room_id: 205,
    rate_id: null,
    hotel_id: 1,
    status: 'CONFIRMED',
    notes: 'Llegada en la tarde',
    nights: 5,
    room_amount: 1792000,
    services_amount: 150000,
    total_amount: 1942000,
    paid_amount: 900000,
    balance: 1042000,
    payment_status: 'PARTIAL',
    client: {
      id: 7,
      first_name: 'Ana Lucía',
      last_name: 'Barros',
      document: '1118542910',
      phone: '3001112233',
      email: 'ana.barros@posada.demo',
      nationality: 'Colombia',
      hotel_id: 1,
      status: 'ACTIVE'
    },
    room: HABITACIONES_PRUEBA[1],
    services: [
      {
        id: 51,
        quantity: 6,
        unit_price: 25000,
        reservation_id: 2041,
        service_id: 1,
        service: { id: 1, name: 'Desayuno costeño', description: '', price: 25000, status: 'ACTIVE' }
      }
    ],
    payments: [
      {
        id: 81,
        reservation_id: 2041,
        amount: 900000,
        method: 'TRANSFER',
        payment_date: '2026-12-02T15:00:00.000Z',
        reference: 'TRF-900',
        status: 'ACTIVE'
      }
    ],
    checkin: null,
    checkout: null,
    ...parcial
  };
}

const COTIZACION_PRUEBA: ReservationQuoteResponseI = {
  available: true,
  conflicts: [],
  nights: 5,
  breakdown: [
    { date: '2026-12-12', amount: 320000, season_id: null, rate_id: null },
    { date: '2026-12-13', amount: 320000, season_id: null, rate_id: null },
    { date: '2026-12-14', amount: 320000, season_id: null, rate_id: null },
    { date: '2026-12-15', amount: 416000, season_id: 10, rate_id: null },
    { date: '2026-12-16', amount: 416000, season_id: 10, rate_id: null }
  ],
  room_amount: 1792000,
  currency: 'COP'
};

const texto = (el: Element | null): string =>
  (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('Módulo de Reservas', () => {
  describe('Lógica del cuadro Gantt (reservas.gantt.ts)', () => {
    it('construye bandas de temporada y recorta barras que inician antes o terminan después del rango', () => {
      const dias = construirDiasGantt('2026-12-04', '2026-12-04', TEMPORADAS_PRUEBA, 14);
      const bandas = construirBandasTemporada(dias);

      expect(dias.length).toBe(14);
      expect(bandas.length).toBe(2);
      expect(bandas[0]).toEqual({
        seasonId: null,
        label: 'Tarifa base',
        span: 11,
        isHigh: false,
        startsTransition: false
      });
      expect(bandas[1]).toEqual({
        seasonId: 10,
        label: 'Temporada alta de fin de año (+30 %)',
        span: 3,
        isHigh: true,
        startsTransition: true
      });

      const iniciaAntes = crearReservaBase({
        id: 10,
        room_id: 101,
        start_date: '2026-12-02',
        end_date: '2026-12-06',
        status: 'CHECKED_IN',
        nights: 4
      });
      const terminaDespues = crearReservaBase({
        id: 11,
        room_id: 101,
        start_date: '2026-12-15',
        end_date: '2026-12-20',
        status: 'CONFIRMED',
        nights: 5
      });

      const filas = construirFilasGantt(
        HABITACIONES_PRUEBA,
        [iniciaAntes, terminaDespues],
        dias,
        '2026-12-04'
      );

      const fila101 = filas.find((f) => f.roomId === 101);
      expect(fila101).toBeDefined();

      const sumaColumnas = fila101!.cells.reduce(
        (acc, celda) => acc + (celda.tipo === 'reserva' ? celda.span : 1),
        0
      );
      expect(sumaColumnas).toBe(14);

      const primeraCelda = fila101!.cells[0];
      expect(primeraCelda.tipo).toBe('reserva');
      if (primeraCelda.tipo === 'reserva') {
        expect(primeraCelda.span).toBe(2); // noches 4 y 5 dic
        expect(primeraCelda.startsBeforeRange).toBeTrue();
        expect(primeraCelda.endsAfterRange).toBeFalse();
      }

      const ultimaCelda = fila101!.cells[fila101!.cells.length - 1];
      expect(ultimaCelda.tipo).toBe('reserva');
      if (ultimaCelda.tipo === 'reserva') {
        expect(ultimaCelda.span).toBe(3); // noches 15, 16 y 17 dic
        expect(ultimaCelda.startsBeforeRange).toBeFalse();
        expect(ultimaCelda.endsAfterRange).toBeTrue();
      }
    });

    it('agrupa las reservas activas por día para la vista móvil', () => {
      const dias = construirDiasGantt('2026-12-12', '2026-12-12', TEMPORADAS_PRUEBA, 14);
      const reserva = crearReservaBase();
      const grupos = construirAgendaMovil(dias, [reserva], 'Ana', 'CONFIRMED');

      expect(grupos.length).toBe(5);
      expect(grupos[0].date).toBe('2026-12-12');
      expect(grupos[0].isToday).toBeTrue();
      expect(grupos[3].isHighSeason).toBeTrue();
    });

    it('construye el desglose por noche combinando la cotización y las temporadas', () => {
      const filas = construirDesgloseNoches(COTIZACION_PRUEBA, TEMPORADAS_PRUEBA);

      expect(filas.length).toBe(5);
      expect(filas[0]).toEqual({
        date: '2026-12-12',
        seasonName: 'Tarifa base',
        seasonLabel: 'Tarifa base',
        hasSeason: false,
        isHighSeason: false,
        amount: 320000
      });
      expect(filas[3]).toEqual({
        date: '2026-12-15',
        seasonName: 'Temporada alta de fin de año',
        seasonLabel: 'Temporada alta de fin de año',
        hasSeason: true,
        isHighSeason: true,
        amount: 416000
      });

      const conTemporadaMedia = construirDesgloseNoches(
        {
          ...COTIZACION_PRUEBA,
          breakdown: [{ date: '2026-12-10', amount: 320000, season_id: 9, rate_id: null }]
        },
        [
          {
            id: 9,
            name: 'Temporada media',
            start_date: '2026-10-31',
            end_date: '2026-12-13',
            price_multiplier: 1,
            hotel_id: 1,
            status: 'ACTIVE'
          }
        ]
      );
      expect(conTemporadaMedia[0]).toEqual({
        date: '2026-12-10',
        seasonName: 'Temporada media',
        seasonLabel: 'Temporada media',
        hasSeason: true,
        isHighSeason: false,
        amount: 320000
      });
    });
  });

  describe('ReservasPage (cuadro de ocupación)', () => {
    let httpTesting: HttpTestingController;

    beforeEach(() => {
      TestBed.configureTestingModule({
        imports: [ReservasPage],
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          provideRouter([])
        ]
      });
      httpTesting = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
      httpTesting.verify();
    });

    it('carga habitaciones, temporadas y reservas del rango de 14 días y navega a la siguiente quincena', () => {
      const fixture = TestBed.createComponent(ReservasPage);
      fixture.detectChanges();

      httpTesting.expectOne(`${environment.apiUrl}/rooms`).flush(HABITACIONES_PRUEBA);
      httpTesting.expectOne(`${environment.apiUrl}/seasons`).flush(TEMPORADAS_PRUEBA);
      const reqInicial = httpTesting.expectOne((r) =>
        r.url === `${environment.apiUrl}/reservations` && r.params.has('from') && r.params.has('to')
      );
      reqInicial.flush([crearReservaBase({ start_date: reqInicial.request.params.get('from')!, end_date: reqInicial.request.params.get('to')! })]);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      expect(host.querySelectorAll('.gantt-fila').length).toBe(2);
      expect(host.textContent).toContain('Ana Lucía Barros');

      const btnSiguiente = host.querySelector('button[aria-label="Quincena siguiente"]') as HTMLButtonElement;
      btnSiguiente.click();
      fixture.detectChanges();

      const reqSiguiente = httpTesting.expectOne((r) =>
        r.url === `${environment.apiUrl}/reservations` &&
        r.params.get('from') !== reqInicial.request.params.get('from')
      );
      reqSiguiente.flush([]);
      fixture.detectChanges();

      expect(host.querySelectorAll('.gantt-celda-libre-btn').length).toBeGreaterThan(0);
    });

    it('filtra por estado cancelada consultando a la API y muestra error recuperable si falla la carga', () => {
      const fixture = TestBed.createComponent(ReservasPage);
      fixture.detectChanges();

      httpTesting
        .expectOne(`${environment.apiUrl}/rooms`)
        .flush({ error: 'Fallo temporal de habitaciones' }, { status: 500, statusText: 'Server Error' });
      httpTesting
        .match(`${environment.apiUrl}/seasons`)
        .filter((req) => !req.cancelled)
        .forEach((req) => req.flush(TEMPORADAS_PRUEBA));
      httpTesting
        .match((r) => r.url === `${environment.apiUrl}/reservations`)
        .filter((req) => !req.cancelled)
        .forEach((req) => req.flush([]));
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      expect(host.textContent).toContain('Fallo temporal de habitaciones');

      const btnReintentar = Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Reintentar')
      ) as HTMLButtonElement;
      btnReintentar.click();
      fixture.detectChanges();

      httpTesting.expectOne(`${environment.apiUrl}/rooms`).flush(HABITACIONES_PRUEBA);
      httpTesting.expectOne(`${environment.apiUrl}/seasons`).flush(TEMPORADAS_PRUEBA);
      httpTesting.expectOne((r) => r.url === `${environment.apiUrl}/reservations`).flush([]);
      fixture.detectChanges();

      const selectEstado = host.querySelector('#filtro-estado-res') as HTMLSelectElement;
      selectEstado.value = 'CANCELLED';
      selectEstado.dispatchEvent(new Event('change'));
      fixture.detectChanges();

      const reqCanceladas = httpTesting.expectOne(
        (r) => r.url === `${environment.apiUrl}/reservations` && r.params.get('status') === 'CANCELLED'
      );
      reqCanceladas.flush([crearReservaBase({ id: 2050, status: 'CANCELLED' })]);
      fixture.detectChanges();

      expect(host.textContent).toContain('Ana Lucía Barros');
    });
  });

  describe('ReservaFormularioPage (nueva reserva)', () => {
    let httpTesting: HttpTestingController;

    function configurar(
      queryParams: Record<string, string>,
      routeParams: Record<string, string> = {}
    ) {
      TestBed.configureTestingModule({
        imports: [ReservaFormularioPage],
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          provideRouter([]),
          provideAnimationsAsync(),
          providePrimeNG({ theme: { preset: PosadaPreset, options: { darkModeSelector: false } } }),
          MessageService,
          {
            provide: ActivatedRoute,
            useValue: {
              paramMap: of(convertToParamMap(routeParams)),
              queryParamMap: of(convertToParamMap(queryParams)),
              snapshot: {
                paramMap: convertToParamMap(routeParams),
                queryParamMap: convertToParamMap(queryParams)
              }
            }
          }
        ]
      });

      httpTesting = TestBed.inject(HttpTestingController);
      const fixture = TestBed.createComponent(ReservaFormularioPage);
      fixture.detectChanges();
      return fixture;
    }

    afterEach(() => {
      httpTesting.verify();
    });

    it('muestra el desglose por noche desde quote y vuelve a consultar disponibilidad tras 409', () => {
      const fixture = configurar({
        habitacion: '205',
        desde: '2026-12-12',
        hasta: '2026-12-17',
        cliente: '7'
      });

      httpTesting.expectOne(`${environment.apiUrl}/seasons`).flush(TEMPORADAS_PRUEBA);
      httpTesting.expectOne(`${environment.apiUrl}/clients`).flush([]);
      httpTesting.expectOne(`${environment.apiUrl}/clients/7`).flush(crearReservaBase().client!);
      fixture.detectChanges();

      const reqAvail1 = httpTesting.expectOne(
        (r) => r.url === `${environment.apiUrl}/reservations/availability`
      );
      reqAvail1.flush([{ room: HABITACIONES_PRUEBA[1], nights: 5, room_amount: 1792000 }]);
      fixture.detectChanges();

      const reqQuote = httpTesting.expectOne(
        (r) => r.url === `${environment.apiUrl}/reservations/quote` && r.params.get('room_id') === '205'
      );
      reqQuote.flush(COTIZACION_PRUEBA);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      expect(host.textContent).toContain('Temporada alta de fin de año');
      expect(texto(host)).toContain('$ 1.792.000');

      const formulario = host.querySelector('form') as HTMLFormElement;
      formulario.dispatchEvent(new Event('submit'));
      fixture.detectChanges();

      const reqPost = httpTesting.expectOne(`${environment.apiUrl}/reservations`);
      expect(reqPost.request.method).toBe('POST');
      reqPost.flush(
        { error: 'La habitación no está disponible en las fechas seleccionadas' },
        { status: 409, statusText: 'Conflict' }
      );
      fixture.detectChanges();

      expect(host.textContent).toContain('La habitación no está disponible en las fechas seleccionadas');

      // Debe volver a consultar disponibilidad después del 409 y refrescar la cotización de la habitación elegida
      const reqAvail2 = httpTesting.expectOne(
        (r) => r.url === `${environment.apiUrl}/reservations/availability`
      );
      reqAvail2.flush([]);
      const reqQuote2 = httpTesting.expectOne(
        (r) => r.url === `${environment.apiUrl}/reservations/quote` && r.params.get('room_id') === '205'
      );
      reqQuote2.flush({ ...COTIZACION_PRUEBA, available: false });
      fixture.detectChanges();
    });

    it('crea la reserva correctamente y navega a su ficha', () => {
      const fixture = configurar({
        habitacion: '205',
        desde: '2026-12-12',
        hasta: '2026-12-17',
        cliente: '7'
      });
      const router = TestBed.inject(Router);
      const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

      httpTesting.expectOne(`${environment.apiUrl}/seasons`).flush(TEMPORADAS_PRUEBA);
      httpTesting.expectOne(`${environment.apiUrl}/clients`).flush([]);
      httpTesting.expectOne(`${environment.apiUrl}/clients/7`).flush(crearReservaBase().client!);
      httpTesting.expectOne((r) => r.url === `${environment.apiUrl}/reservations/availability`).flush([
        { room: HABITACIONES_PRUEBA[1], nights: 5, room_amount: 1792000 }
      ]);
      httpTesting.expectOne((r) => r.url === `${environment.apiUrl}/reservations/quote`).flush(COTIZACION_PRUEBA);
      fixture.detectChanges();

      const formulario = (fixture.nativeElement as HTMLElement).querySelector('form') as HTMLFormElement;
      formulario.dispatchEvent(new Event('submit'));
      fixture.detectChanges();

      const reqPost = httpTesting.expectOne(`${environment.apiUrl}/reservations`);
      reqPost.flush(crearReservaBase({ id: 2099 }), { status: 201, statusText: 'Created' });

      // Refresco interno disparado por ReservationService.create
      httpTesting.match(`${environment.apiUrl}/reservations`).forEach((r) => r.flush([]));
      expect(navigateSpy).toHaveBeenCalledWith(['/reservas', 2099]);
    });

    it('permite editar una reserva existente usando exclude_id en quote y PATCH al guardar', () => {
      const fixture = configurar({}, { id: '2041' });
      const router = TestBed.inject(Router);
      const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

      const original = crearReservaBase();
      httpTesting.expectOne(`${environment.apiUrl}/reservations/2041`).flush(original);
      httpTesting.expectOne(`${environment.apiUrl}/seasons`).flush(TEMPORADAS_PRUEBA);
      httpTesting.expectOne(`${environment.apiUrl}/clients`).flush([original.client!]);
      fixture.detectChanges();

      httpTesting
        .expectOne((r) => r.url === `${environment.apiUrl}/reservations/availability`)
        .flush([{ room: HABITACIONES_PRUEBA[1], nights: 5, room_amount: 1792000 }]);
      const reqQuote = httpTesting.expectOne(
        (r) =>
          r.url === `${environment.apiUrl}/reservations/quote` &&
          r.params.get('exclude_id') === '2041'
      );
      reqQuote.flush(COTIZACION_PRUEBA);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      expect(host.textContent).toContain('Editar reserva #R-2041');

      const formulario = host.querySelector('form') as HTMLFormElement;
      formulario.dispatchEvent(new Event('submit'));
      fixture.detectChanges();

      const reqPatch = httpTesting.expectOne(`${environment.apiUrl}/reservations/2041`);
      expect(reqPatch.request.method).toBe('PATCH');
      reqPatch.flush(original);

      httpTesting.match(`${environment.apiUrl}/reservations`).forEach((r) => r.flush([]));
      expect(navigateSpy).toHaveBeenCalledWith(['/reservas', 2041]);
    });

    it('registra un nuevo huésped desde el diálogo y muestra error 409 en el campo documento', () => {
      const fixture = configurar({
        habitacion: '205',
        desde: '2026-12-12',
        hasta: '2026-12-17'
      });

      httpTesting.expectOne(`${environment.apiUrl}/seasons`).flush(TEMPORADAS_PRUEBA);
      httpTesting.expectOne(`${environment.apiUrl}/clients`).flush([]);
      httpTesting
        .expectOne((r) => r.url === `${environment.apiUrl}/reservations/availability`)
        .flush([{ room: HABITACIONES_PRUEBA[1], nights: 5, room_amount: 1792000 }]);
      httpTesting
        .expectOne((r) => r.url === `${environment.apiUrl}/reservations/quote`)
        .flush(COTIZACION_PRUEBA);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      const btnNuevo = Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Nuevo huésped')
      ) as HTMLButtonElement;
      btnNuevo.click();
      fixture.detectChanges();

      const inputNombre = document.querySelector('#cli-first-name') as HTMLInputElement;
      const inputApellido = document.querySelector('#cli-last-name') as HTMLInputElement;
      const inputDoc = document.querySelector('#cli-document') as HTMLInputElement;

      inputNombre.value = 'Pedro';
      inputNombre.dispatchEvent(new Event('input'));
      inputApellido.value = 'Salazar';
      inputApellido.dispatchEvent(new Event('input'));
      inputDoc.value = '1118542910';
      inputDoc.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      const formCliente = inputDoc.closest('form') as HTMLFormElement;
      formCliente.dispatchEvent(new Event('submit'));
      fixture.detectChanges();

      const reqError = httpTesting.expectOne(`${environment.apiUrl}/clients`);
      expect(reqError.request.method).toBe('POST');
      reqError.flush(
        { error: 'Ya existe un cliente con ese documento en este hotel' },
        { status: 409, statusText: 'Conflict' }
      );
      fixture.detectChanges();

      expect(document.body.textContent).toContain(
        'Ya existe un cliente con ese documento en este hotel'
      );

      inputDoc.value = '1118999888';
      inputDoc.dispatchEvent(new Event('input'));
      formCliente.dispatchEvent(new Event('submit'));
      fixture.detectChanges();

      const reqOk = httpTesting.expectOne(`${environment.apiUrl}/clients`);
      reqOk.flush(
        {
          id: 99,
          first_name: 'Pedro',
          last_name: 'Salazar',
          document: '1118999888',
          hotel_id: 1,
          status: 'ACTIVE'
        },
        { status: 201, statusText: 'Created' }
      );
      httpTesting.match(`${environment.apiUrl}/clients`).forEach((r) => r.flush([]));
      fixture.detectChanges();

      expect(host.textContent).toContain('Pedro Salazar');
    });
  });

  describe('ReservaDetallePage (ficha y acciones)', () => {
    let httpTesting: HttpTestingController;

    function configurar(reserva: ReservationResponseI, queryParams: Record<string, string> = {}) {
      TestBed.configureTestingModule({
        imports: [ReservaDetallePage],
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          provideRouter([]),
          provideAnimationsAsync(),
          providePrimeNG({ theme: { preset: PosadaPreset, options: { darkModeSelector: false } } }),
          ConfirmationService,
          MessageService,
          {
            provide: ActivatedRoute,
            useValue: {
              paramMap: of(convertToParamMap({ id: String(reserva.id) })),
              queryParamMap: of(convertToParamMap(queryParams)),
              snapshot: {
                paramMap: convertToParamMap({ id: String(reserva.id) }),
                queryParamMap: convertToParamMap(queryParams)
              }
            }
          }
        ]
      });

      httpTesting = TestBed.inject(HttpTestingController);
      const fixture = TestBed.createComponent(ReservaDetallePage);
      fixture.detectChanges();

      flushCargaDetalle(reserva);
      fixture.detectChanges();
      return fixture;
    }

    function flushCargaDetalle(reserva: ReservationResponseI): void {
      httpTesting.expectOne(`${environment.apiUrl}/reservations/${reserva.id}`).flush(reserva);
      httpTesting.expectOne(`${environment.apiUrl}/seasons`).flush(TEMPORADAS_PRUEBA);
      const servicios: ServiceResponseI[] = [
        { id: 1, name: 'Desayuno costeño', description: '', price: 25000, status: 'ACTIVE' }
      ];
      httpTesting.expectOne(`${environment.apiUrl}/services`).flush(servicios);
      httpTesting
        .expectOne((r) => r.url === `${environment.apiUrl}/reservations/quote`)
        .flush(COTIZACION_PRUEBA);
    }

    afterEach(() => {
      httpTesting.verify();
    });

    it('abre el diálogo de pago prellenado con el saldo al recibir ?accion=cobrar y registra el pago', () => {
      const reserva = crearReservaBase({ balance: 1042000 });
      const fixture = configurar(reserva, { accion: 'cobrar' });
      const host = fixture.nativeElement as HTMLElement;

      const inputMonto = document.querySelector('#pago-monto') as HTMLInputElement | null;
      expect(inputMonto).not.toBeNull();
      expect(Number(inputMonto?.value)).toBe(1042000);

      const formPago = document.querySelector('#pago-monto')?.closest('form') as HTMLFormElement;
      formPago.dispatchEvent(new Event('submit'));
      fixture.detectChanges();

      const reqPago = httpTesting.expectOne(`${environment.apiUrl}/payments`);
      expect(reqPago.request.method).toBe('POST');
      expect(reqPago.request.body).toEqual({
        reservation_id: 2041,
        amount: 1042000,
        method: 'CASH'
      });
      reqPago.flush(
        {
          id: 99,
          reservation_id: 2041,
          amount: 1042000,
          method: 'CASH',
          payment_date: '2026-12-12T10:00:00.000Z',
          status: 'ACTIVE'
        },
        { status: 201, statusText: 'Created' }
      );

      httpTesting.match(`${environment.apiUrl}/payments`).forEach((r) => r.flush([]));
      flushCargaDetalle(crearReservaBase({ paid_amount: 1942000, balance: 0, payment_status: 'PAID' }));
      fixture.detectChanges();

      expect(host.textContent).toContain('Pagada');
    });

    it('deshabilita check-out con explicación cuando existe saldo pendiente', () => {
      const reserva = crearReservaBase({ status: 'CHECKED_IN', balance: 500000 });
      const fixture = configurar(reserva);
      const host = fixture.nativeElement as HTMLElement;

      const botonCheckout = Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Check-out')
      ) as HTMLButtonElement | undefined;

      expect(botonCheckout).toBeDefined();
      expect(botonCheckout?.disabled).toBeTrue();
      expect(host.textContent).toContain('Check-out deshabilitado');
      expect(texto(host)).toContain('$ 500.000');
    });

    it('permite confirmar y hacer check-in tras confirmación del usuario', () => {
      const reserva = crearReservaBase({ status: 'PENDING', payments: [], paid_amount: 0, balance: 1942000, payment_status: 'UNPAID' });
      const fixture = configurar(reserva);
      const host = fixture.nativeElement as HTMLElement;

      const confirmationService = TestBed.inject(ConfirmationService);
      spyOn(confirmationService, 'confirm').and.callFake((conf: Confirmation) => {
        conf.accept?.();
        return confirmationService;
      });

      const botonConfirmar = Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Confirmar')
      ) as HTMLButtonElement;
      botonConfirmar.click();

      const reqConfirm = httpTesting.expectOne(`${environment.apiUrl}/reservations/2041/confirm`);
      expect(reqConfirm.request.method).toBe('POST');
      reqConfirm.flush(crearReservaBase({ status: 'CONFIRMED' }));
      httpTesting.match(`${environment.apiUrl}/reservations`).forEach((r) => r.flush([]));
      flushCargaDetalle(crearReservaBase({ status: 'CONFIRMED' }));
      fixture.detectChanges();

      const botonCheckIn = Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Check-in')
      ) as HTMLButtonElement;
      botonCheckIn.click();

      const reqCheckIn = httpTesting.expectOne(`${environment.apiUrl}/reservations/2041/check-in`);
      expect(reqCheckIn.request.method).toBe('POST');
      reqCheckIn.flush({ id: 1, reservation_id: 2041, time: '2026-12-12T15:00:00.000Z', observation: null }, { status: 201, statusText: 'Created' });
      httpTesting.match(`${environment.apiUrl}/reservations`).forEach((r) => r.flush([]));
      flushCargaDetalle(crearReservaBase({ status: 'CHECKED_IN' }));
      fixture.detectChanges();

      expect(host.textContent).toContain('En casa');
    });

    it('muestra error 409 en el campo monto cuando el pago supera el saldo', () => {
      const reserva = crearReservaBase({ balance: 500000 });
      const fixture = configurar(reserva, { accion: 'cobrar' });

      const formPago = document.querySelector('#pago-monto')?.closest('form') as HTMLFormElement;
      formPago.dispatchEvent(new Event('submit'));
      fixture.detectChanges();

      const reqPago = httpTesting.expectOne(`${environment.apiUrl}/payments`);
      reqPago.flush(
        { error: 'El monto supera el saldo pendiente de la reserva' },
        { status: 409, statusText: 'Conflict' }
      );
      fixture.detectChanges();

      expect(document.body.textContent).toContain('El monto supera el saldo pendiente de la reserva');
    });

    it('permite hacer check-out cuando el saldo es 0 tras confirmación', () => {
      const reserva = crearReservaBase({
        status: 'CHECKED_IN',
        paid_amount: 1942000,
        balance: 0,
        payment_status: 'PAID'
      });
      const fixture = configurar(reserva);
      const host = fixture.nativeElement as HTMLElement;

      const confirmationService = TestBed.inject(ConfirmationService);
      spyOn(confirmationService, 'confirm').and.callFake((conf: Confirmation) => {
        conf.accept?.();
        return confirmationService;
      });

      const botonCheckOut = Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Check-out')
      ) as HTMLButtonElement;
      expect(botonCheckOut.disabled).toBeFalse();
      botonCheckOut.click();

      const reqCheckOut = httpTesting.expectOne(`${environment.apiUrl}/reservations/2041/check-out`);
      expect(reqCheckOut.request.method).toBe('POST');
      reqCheckOut.flush(
        { id: 2, reservation_id: 2041, time: '2026-12-17T11:00:00.000Z', observation: null },
        { status: 201, statusText: 'Created' }
      );
      httpTesting.match(`${environment.apiUrl}/reservations`).forEach((r) => r.flush([]));
      flushCargaDetalle(crearReservaBase({ status: 'CHECKED_OUT', paid_amount: 1942000, balance: 0, payment_status: 'PAID' }));
      fixture.detectChanges();

      expect(host.textContent).toContain('Salió');
    });

    it('deshabilita cancelar si hay pagos activos y permite cancelar cuando no hay pagos', () => {
      const conPago = crearReservaBase({ status: 'CONFIRMED' });
      const fixture = configurar(conPago);
      const host = fixture.nativeElement as HTMLElement;

      const botonCancelarBloqueado = Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.trim() === 'Cancelar'
      ) as HTMLButtonElement;
      expect(botonCancelarBloqueado.disabled).toBeTrue();

      const confirmationService = TestBed.inject(ConfirmationService);
      spyOn(confirmationService, 'confirm').and.callFake((conf: Confirmation) => {
        conf.accept?.();
        return confirmationService;
      });

      const botonAnular = Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.trim() === 'Anular'
      ) as HTMLButtonElement;
      botonAnular.click();

      const reqVoid = httpTesting.expectOne(`${environment.apiUrl}/payments/81/void`);
      expect(reqVoid.request.method).toBe('POST');
      reqVoid.flush({ ...conPago.payments![0], status: 'CANCELLED' });
      httpTesting.match(`${environment.apiUrl}/payments`).forEach((r) => r.flush([]));

      const sinPagosActivos = crearReservaBase({
        status: 'CONFIRMED',
        paid_amount: 0,
        balance: 1942000,
        payment_status: 'UNPAID',
        payments: [{ ...conPago.payments![0], status: 'CANCELLED' }]
      });
      flushCargaDetalle(sinPagosActivos);
      fixture.detectChanges();

      const botonCancelarHabilitado = Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent?.trim() === 'Cancelar'
      ) as HTMLButtonElement;
      expect(botonCancelarHabilitado.disabled).toBeFalse();
      botonCancelarHabilitado.click();

      const reqCancel = httpTesting.expectOne(`${environment.apiUrl}/reservations/2041/cancel`);
      expect(reqCancel.request.method).toBe('POST');
      reqCancel.flush({ ...sinPagosActivos, status: 'CANCELLED' });
      httpTesting.match(`${environment.apiUrl}/reservations`).forEach((r) => r.flush([]));
      flushCargaDetalle({ ...sinPagosActivos, status: 'CANCELLED' });
      fixture.detectChanges();

      expect(host.textContent).toContain('Cancelada');
    });

    it('agrega y quita un servicio adicional en la reserva', () => {
      const reserva = crearReservaBase({ status: 'CHECKED_IN' });
      const fixture = configurar(reserva);
      const host = fixture.nativeElement as HTMLElement;

      const selectServicio = host.querySelector('#det-servicio-id') as HTMLSelectElement;
      selectServicio.value = selectServicio.options[1].value;
      selectServicio.dispatchEvent(new Event('change'));
      fixture.detectChanges();

      const formServicio = selectServicio.closest('form') as HTMLFormElement;
      formServicio.dispatchEvent(new Event('submit'));
      fixture.detectChanges();

      const reqAdd = httpTesting.expectOne(`${environment.apiUrl}/reservations/2041/services`);
      expect(reqAdd.request.method).toBe('POST');
      expect(reqAdd.request.body).toEqual({ service_id: 1, quantity: 1 });
      reqAdd.flush(
        { id: 52, reservation_id: 2041, service_id: 1, quantity: 1, unit_price: 25000 },
        { status: 201, statusText: 'Created' }
      );
      flushCargaDetalle(reserva);
      fixture.detectChanges();

      const confirmationService = TestBed.inject(ConfirmationService);
      spyOn(confirmationService, 'confirm').and.callFake((conf: Confirmation) => {
        conf.accept?.();
        return confirmationService;
      });

      const botonQuitar = host.querySelector(
        'button[aria-label*="Quitar servicio"]'
      ) as HTMLButtonElement;
      botonQuitar.click();

      const reqDel = httpTesting.expectOne(`${environment.apiUrl}/reservations/2041/services/51`);
      expect(reqDel.request.method).toBe('DELETE');
      reqDel.flush(null, { status: 204, statusText: 'No Content' });
      flushCargaDetalle(crearReservaBase({ status: 'CHECKED_IN', services: [], services_amount: 0 }));
      fixture.detectChanges();

      expect(host.textContent).toContain('No hay servicios adicionales cargados.');
    });
  });
});
