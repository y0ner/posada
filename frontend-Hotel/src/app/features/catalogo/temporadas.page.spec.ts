import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SeasonResponseI } from '../../models/Season';
import { HotelContextService } from '../../services/hotel-context.service';
import { PosadaPreset } from '../../tema/posada.preset';
import { TemporadasPage } from './temporadas.page';

const TEMPORADAS_MOCK: SeasonResponseI[] = [
  {
    id: 1,
    name: 'Temporada media',
    start_date: '2026-11-01',
    end_date: '2026-12-14',
    price_multiplier: 1,
    hotel_id: 1,
    status: 'ACTIVE'
  },
  {
    id: 2,
    name: 'Temporada alta de fin de año',
    start_date: '2026-12-15',
    end_date: '2027-01-15',
    price_multiplier: 1.3,
    hotel_id: 1,
    status: 'ACTIVE'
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

describe('TemporadasPage', () => {
  let httpTesting: HttpTestingController;

  function configurar() {
    TestBed.configureTestingModule({
      imports: [TemporadasPage],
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
    const fixture = TestBed.createComponent(TemporadasPage);
    fixture.detectChanges();

    const req = httpTesting.expectOne((r) => r.url === `${environment.apiUrl}/seasons` && r.method === 'GET');
    req.flush(TEMPORADAS_MOCK);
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

  it('muestra las bandas de temporadas en la línea de tiempo de 12 meses y la tabla', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const bandas = host.querySelectorAll('.timeline-banda');
    expect(bandas.length).toBeGreaterThanOrEqual(1);
    expect(host.querySelector('.timeline-pista')?.textContent).toContain('Temporada alta de fin de año');
    expect(host.querySelector('table')?.textContent).toContain('Temporada media');
  });

  it('muestra el error 409 de solape con el nombre de la otra temporada en el campo de fechas', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const btnNuevo = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nueva temporada')
    ) as HTMLButtonElement;
    btnNuevo.click();
    fixture.detectChanges();

    const nombre = host.querySelector('#season-name') as HTMLInputElement;
    const inicio = host.querySelector('#season-start-date') as HTMLInputElement;
    const fin = host.querySelector('#season-end-date') as HTMLInputElement;
    const mult = host.querySelector('#season-multiplier') as HTMLInputElement;

    nombre.value = 'Puente enero';
    nombre.dispatchEvent(new Event('input'));
    inicio.value = '2027-01-10';
    inicio.dispatchEvent(new Event('input'));
    fin.value = '2027-01-20';
    fin.dispatchEvent(new Event('input'));
    mult.value = '1.2';
    mult.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = host.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postReq = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/seasons` && r.method === 'POST'
    );
    postReq.flush(
      {
        error: 'La temporada se solapa con "Temporada alta de fin de año" (2026-12-15 a 2027-01-15)'
      },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    const errorFecha = host.querySelector('#season-end-date')?.closest('.campo')?.querySelector('[role="alert"]');
    expect(errorFecha?.textContent).toContain('Temporada alta de fin de año');
    expect(host.querySelector('#season-start-date')?.classList.contains('input--error')).toBeTrue();
    expect(host.querySelector('#season-end-date')?.classList.contains('input--error')).toBeTrue();
  });

  it('desactiva una temporada tras confirmar en ConfirmationService', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const confirmationService = TestBed.inject(ConfirmationService);
    const confirmSpy = spyOn(confirmationService, 'confirm').and.callFake((conf: Confirmation) => {
      conf.accept?.();
      return confirmationService;
    });

    const btnDesactivar = host.querySelector(
      'button[aria-label="Desactivar Temporada media"]'
    ) as HTMLButtonElement;
    btnDesactivar.click();

    expect(confirmSpy).toHaveBeenCalled();

    const deleteReq = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/seasons/1` && r.method === 'DELETE'
    );
    deleteReq.flush(null, { status: 204, statusText: 'No Content' });

    const recargas = httpTesting.match(
      (r) => r.url === `${environment.apiUrl}/seasons` && r.method === 'GET'
    );
    expect(recargas.length).toBeGreaterThanOrEqual(1);
    for (const r of recargas) {
      r.flush([TEMPORADAS_MOCK[1]]);
    }
    fixture.detectChanges();
  });

  it('crea una temporada desde un hueco de la línea de tiempo y valida fin >= inicio', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const btnHueco = host.querySelector('.timeline-hueco-btn') as HTMLButtonElement;
    expect(btnHueco).not.toBeNull();
    btnHueco.click();
    fixture.detectChanges();

    const nombre = host.querySelector('#season-name') as HTMLInputElement;
    const inicio = host.querySelector('#season-start-date') as HTMLInputElement;
    const fin = host.querySelector('#season-end-date') as HTMLInputElement;

    const fechaInicioOriginal = inicio.value;
    const fechaFinOriginal = fin.value;

    nombre.value = 'Temporada media puente';
    nombre.dispatchEvent(new Event('input'));
    fin.value = '2000-01-01';
    fin.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = host.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(host.textContent).toContain('La fecha de fin debe ser mayor o igual a la fecha de inicio.');

    inicio.value = fechaInicioOriginal;
    inicio.dispatchEvent(new Event('input'));
    fin.value = fechaFinOriginal;
    fin.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postReq = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/seasons` && r.method === 'POST'
    );
    expect(postReq.request.body.start_date).toBe(fechaInicioOriginal);
    expect(postReq.request.body.end_date).toBe(fechaFinOriginal);
    postReq.flush({
      id: 9,
      ...postReq.request.body,
      status: 'ACTIVE'
    });
  });
});
