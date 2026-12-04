import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ClientResponseI } from '../../models/Client';
import { ReservationResponseI } from '../../models/Reservation';
import { AuthService } from '../../services/auth.service';
import { HuespedFichaPage } from './huesped-ficha.page';

const CLIENTE_MOCK: ClientResponseI = {
  id: 3,
  first_name: 'Mariana',
  last_name: 'Pacheco Ríos',
  document: 'CC-1048920145',
  phone: '+57 301 555 0103',
  email: 'mariana.pacheco@posada.demo',
  nationality: 'Colombia',
  hotel_id: 1,
  status: 'ACTIVE'
};

const ESTANCIA_ACTIVA: ReservationResponseI = {
  id: 1,
  reservation_date: '2026-11-29T16:20:00.000Z',
  start_date: '2026-12-02',
  end_date: '2026-12-06',
  number_of_guests: 1,
  client_id: 3,
  room_id: 1,
  rate_id: 1,
  hotel_id: 1,
  status: 'CHECKED_IN',
  nights: 4,
  room_amount: 720000,
  services_amount: 50000,
  total_amount: 770000,
  paid_amount: 385000,
  balance: 385000,
  payment_status: 'PARTIAL',
  room: {
    id: 1,
    number: 101,
    floor: 1,
    capacity: 2,
    description: 'Habitación estándar',
    base_price: 180000,
    available: true,
    roomtype_id: 1,
    hotel_id: 1,
    status: 'ACTIVE'
  }
};

const ESTANCIA_CANCELADA: ReservationResponseI = {
  id: 99,
  reservation_date: '2026-10-10T10:00:00.000Z',
  start_date: '2026-11-01',
  end_date: '2026-11-03',
  number_of_guests: 1,
  client_id: 3,
  room_id: 2,
  rate_id: null,
  hotel_id: 1,
  status: 'CANCELLED',
  nights: 2,
  room_amount: 360000,
  services_amount: 0,
  total_amount: 360000,
  paid_amount: 0,
  balance: 360000,
  payment_status: 'UNPAID'
};

describe('HuespedFichaPage', () => {
  let httpTesting: HttpTestingController;
  let confirmationService: ConfirmationService;
  const texto = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

  function configurar() {
    TestBed.configureTestingModule({
      imports: [HuespedFichaPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        MessageService,
        ConfirmationService,
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '3' })),
            snapshot: { paramMap: convertToParamMap({ id: '3' }) }
          }
        }
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    confirmationService = TestBed.inject(ConfirmationService);
    const fixture = TestBed.createComponent(HuespedFichaPage);
    fixture.detectChanges();
    return fixture;
  }

  function responderCargaInicial(cliente = CLIENTE_MOCK) {
    httpTesting.expectOne(`${environment.apiUrl}/clients/3`).flush(cliente);
    httpTesting
      .expectOne(
        (r) =>
          r.url === `${environment.apiUrl}/reservations` &&
          r.params.get('client_id') === '3' &&
          !r.params.has('status')
      )
      .flush([ESTANCIA_ACTIVA]);
    httpTesting
      .expectOne(
        (r) =>
          r.url === `${environment.apiUrl}/reservations` &&
          r.params.get('client_id') === '3' &&
          r.params.get('status') === 'CANCELLED'
      )
      .flush([ESTANCIA_CANCELADA]);
  }

  afterEach(() => {
    httpTesting.verify();
    TestBed.inject(AuthService).clearSession();
  });

  it('muestra datos de contacto, estancias incluidas las canceladas y totales', () => {
    const fixture = configurar();
    responderCargaInicial();
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const contenido = texto(host);
    expect(contenido).toContain('Mariana Pacheco Ríos');
    expect(contenido).toContain('CC-1048920145');
    expect(contenido).toContain('#R-1');
    expect(contenido).toContain('#R-99');
    expect(contenido).toContain('Cancelada');
    expect(contenido).toContain('Total en estancias');
    expect(contenido).toContain('total en estancias');
    expect(contenido).toContain('$ 770.000');
    expect(contenido).toContain('$ 385.000');

    const botonNueva = host.querySelector('a[href*="/reservas/nueva"]') as HTMLAnchorElement;
    expect(botonNueva).not.toBeNull();
    expect(botonNueva.getAttribute('href')).toContain('cliente=3');
  });

  it('pide confirmación antes de desactivar el huésped y recarga desde la API', () => {
    const fixture = configurar();
    responderCargaInicial();
    fixture.detectChanges();

    const confirmSpy = spyOn(confirmationService, 'confirm').and.callFake((opts: Confirmation) => {
      opts.accept?.();
      return confirmationService;
    });

    const host = fixture.nativeElement as HTMLElement;
    const botones = Array.from(host.querySelectorAll('button'));
    const botonDesactivar = botones.find((b) => b.textContent?.includes('Desactivar'));
    expect(botonDesactivar).toBeDefined();
    botonDesactivar!.click();

    expect(confirmSpy).toHaveBeenCalled();

    const reqDelete = httpTesting.expectOne(`${environment.apiUrl}/clients/3`);
    expect(reqDelete.request.method).toBe('DELETE');
    reqDelete.flush(null, { status: 204, statusText: 'No Content' });

    responderCargaInicial({ ...CLIENTE_MOCK, status: 'INACTIVE' });
    fixture.detectChanges();

    expect(host.textContent).toContain('Inactivo');
  });

  it('muestra estado vacío cuando el huésped no tiene estancias registradas', () => {
    const fixture = configurar();
    httpTesting.expectOne(`${environment.apiUrl}/clients/3`).flush(CLIENTE_MOCK);
    httpTesting
      .expectOne((r) => r.url === `${environment.apiUrl}/reservations` && !r.params.has('status'))
      .flush([]);
    httpTesting
      .expectOne(
        (r) => r.url === `${environment.apiUrl}/reservations` && r.params.get('status') === 'CANCELLED'
      )
      .flush([]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Este huésped aún no tiene estancias registradas.');
    expect(host.textContent).toContain('Crear primera reserva');
  });

  it('muestra el mensaje del servidor si falla la carga de la ficha', () => {
    const fixture = configurar();
    httpTesting
      .expectOne(`${environment.apiUrl}/clients/3`)
      .flush({ error: 'Cliente no encontrado' }, { status: 404, statusText: 'Not Found' });
    for (const req of httpTesting.match((r) => r.url === `${environment.apiUrl}/reservations`)) {
      if (!req.cancelled) {
        req.flush([]);
      }
    }
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Cliente no encontrado');
    expect(host.textContent).toContain('Reintentar');
  });

  it('oculta los totales en $ 0 si falla la carga de estancias', () => {
    const fixture = configurar();
    httpTesting.expectOne(`${environment.apiUrl}/clients/3`).flush(CLIENTE_MOCK);
    httpTesting
      .expectOne((r) => r.url === `${environment.apiUrl}/reservations` && !r.params.has('status'))
      .flush({ error: 'No se pudieron consultar las reservas' }, { status: 500, statusText: 'Error' });
    for (const req of httpTesting.match(
      (r) => r.url === `${environment.apiUrl}/reservations` && r.params.get('status') === 'CANCELLED'
    )) {
      if (!req.cancelled) {
        req.flush([]);
      }
    }
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('No se pudieron consultar las reservas');
    expect(host.textContent).toContain(
      'No disponible mientras no sea posible cargar las estancias del huésped.'
    );
  });
});
