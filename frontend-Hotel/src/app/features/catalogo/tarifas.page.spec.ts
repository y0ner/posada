import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RateResponseI } from '../../models/Rate';
import { RoomResponseI } from '../../models/Room';
import { RoomTypeResponseI } from '../../models/RoomType';
import { SeasonResponseI } from '../../models/Season';
import { HotelContextService } from '../../services/hotel-context.service';
import { PosadaPreset } from '../../tema/posada.preset';
import { TarifasPage } from './tarifas.page';

const TEMPORADAS_MOCK: SeasonResponseI[] = [
  {
    id: 1,
    name: 'Media',
    start_date: '2026-11-01',
    end_date: '2026-12-14',
    price_multiplier: 1,
    hotel_id: 1,
    status: 'ACTIVE'
  },
  {
    id: 2,
    name: 'Alta',
    start_date: '2026-12-15',
    end_date: '2027-01-15',
    price_multiplier: 1.3,
    hotel_id: 1,
    status: 'ACTIVE'
  }
];

const TIPOS_MOCK: RoomTypeResponseI[] = [
  {
    id: 1,
    name: 'Sencilla',
    description: 'Sencilla',
    max_people: 2,
    includes_breakfast: false,
    status: 'ACTIVE'
  }
];

const HABITACIONES_MOCK: RoomResponseI[] = [
  {
    id: 1,
    number: 101,
    floor: 1,
    capacity: 2,
    description: '',
    base_price: 180000,
    available: true,
    hotel_id: 1,
    roomtype_id: 1,
    status: 'ACTIVE'
  }
];

const TARIFAS_MOCK: RateResponseI[] = [
  {
    id: 10,
    amount: 185000,
    currency: 'COP',
    description: 'Fija media',
    refundable: true,
    season_id: 1,
    roomtype_id: 1,
    status: 'ACTIVE',
    season: TEMPORADAS_MOCK[0],
    roomtype: TIPOS_MOCK[0]
  }
];

function crearHotelContextStub() {
  const hotel$ = new BehaviorSubject<number | null>(1);
  return {
    getCurrentHotel$: () => hotel$.asObservable(),
    getCurrentHotelId: () => hotel$.value,
    appendHotelParam: (params: import('@angular/common/http').HttpParams) =>
      params.set('hotel_id', '1')
  };
}

describe('TarifasPage', () => {
  let httpTesting: HttpTestingController;

  function responderCargaInicial() {
    httpTesting
      .expectOne((r) => r.url === `${environment.apiUrl}/rates` && r.method === 'GET')
      .flush(TARIFAS_MOCK);
    httpTesting
      .expectOne((r) => r.url === `${environment.apiUrl}/seasons` && r.method === 'GET')
      .flush(TEMPORADAS_MOCK);
    httpTesting
      .expectOne((r) => r.url === `${environment.apiUrl}/room-types` && r.method === 'GET')
      .flush(TIPOS_MOCK);
    httpTesting
      .expectOne((r) => r.url === `${environment.apiUrl}/rooms` && r.method === 'GET')
      .flush(HABITACIONES_MOCK);
  }

  function configurar() {
    TestBed.configureTestingModule({
      imports: [TarifasPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideAnimationsAsync('noop'),
        providePrimeNG({ theme: { preset: PosadaPreset, options: { darkModeSelector: false } } }),
        ConfirmationService,
        MessageService,
        { provide: HotelContextService, useValue: crearHotelContextStub() }
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(TarifasPage);
    fixture.detectChanges();
    responderCargaInicial();
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    for (const req of httpTesting.match(() => true)) {
      if (!req.cancelled) {
        req.flush([]);
      }
    }
    httpTesting.verify();
  });

  it('muestra tarifa fija y celda calculada rotulada "por multiplicador"', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const celdas = Array.from(host.querySelectorAll('.matriz-celda')) as HTMLButtonElement[];
    expect(celdas.length).toBe(2);

    // Celda 1: tarifa fija $ 185.000
    expect(celdas[0].classList.contains('matriz-celda--multiplicador')).toBeFalse();
    expect(celdas[0].textContent).toContain('185.000');

    // Celda 2: sin tarifa -> 180000 * 1.3 = 234.000 por multiplicador
    expect(celdas[1].classList.contains('matriz-celda--multiplicador')).toBeTrue();
    expect(celdas[1].textContent).toContain('234.000');
    expect(celdas[1].textContent).toContain('por multiplicador');
  });

  it('crea tarifa al hacer clic en una celda por multiplicador', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const celdaMultiplicador = host.querySelector('.matriz-celda--multiplicador') as HTMLButtonElement;
    celdaMultiplicador.click();
    fixture.detectChanges();

    const montoInput = host.querySelector('#rate-amount') as HTMLInputElement;
    expect(montoInput.value).toBe('234000');

    montoInput.value = '250000';
    montoInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = host.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postReq = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/rates` && r.method === 'POST'
    );
    expect(postReq.request.body).toEqual({
      season_id: 2,
      roomtype_id: 1,
      amount: 250000,
      currency: 'COP',
      refundable: false,
      description: ''
    });

    postReq.flush({
      id: 11,
      ...postReq.request.body,
      status: 'ACTIVE'
    });

    // Atiende recargas de servicio y página
    for (const r of httpTesting.match((req) => req.method === 'GET')) {
      if (r.request.url.endsWith('/rates')) r.flush(TARIFAS_MOCK);
      else if (r.request.url.endsWith('/seasons')) r.flush(TEMPORADAS_MOCK);
      else if (r.request.url.endsWith('/room-types')) r.flush(TIPOS_MOCK);
      else if (r.request.url.endsWith('/rooms')) r.flush(HABITACIONES_MOCK);
    }
    fixture.detectChanges();
  });

  it('desactiva una tarifa tras confirmar en ConfirmationService', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const confirmationService = TestBed.inject(ConfirmationService);
    const confirmSpy = spyOn(confirmationService, 'confirm').and.callFake((conf: Confirmation) => {
      conf.accept?.();
      return confirmationService;
    });

    const btnDesactivar = host.querySelector(
      'button[aria-label="Desactivar tarifa Media Sencilla"]'
    ) as HTMLButtonElement;
    btnDesactivar.click();

    expect(confirmSpy).toHaveBeenCalled();

    const deleteReq = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/rates/10` && r.method === 'DELETE'
    );
    deleteReq.flush(null, { status: 204, statusText: 'No Content' });

    for (const r of httpTesting.match((req) => req.method === 'GET')) {
      r.flush([]);
    }
    fixture.detectChanges();
  });

  it('edita una tarifa al hacer clic en una celda con tarifa fija y muestra 409 en el par', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const celdaFija = host.querySelector('.matriz-celda:not(.matriz-celda--multiplicador)') as HTMLButtonElement;
    celdaFija.click();
    fixture.detectChanges();

    const montoInput = host.querySelector('#rate-amount') as HTMLInputElement;
    expect(montoInput.value).toBe('185000');

    montoInput.value = '199000';
    montoInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (host.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const patchReq = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/rates/10` && r.method === 'PATCH'
    );
    expect(patchReq.request.body.amount).toBe(199000);
    patchReq.flush(
      { error: 'Ya existe una tarifa activa para esta temporada y tipo de habitación' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    const errorPar = host.querySelector('#rate-roomtype')?.closest('.campo')?.querySelector('[role="alert"]');
    expect(errorPar?.textContent).toContain('Ya existe una tarifa activa');
    expect(host.querySelector('#rate-season')?.classList.contains('input--error')).toBeTrue();
    expect(host.querySelector('#rate-roomtype')?.classList.contains('input--error')).toBeTrue();
  });
});
