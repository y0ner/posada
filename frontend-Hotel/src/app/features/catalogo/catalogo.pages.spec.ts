import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { environment } from '../../../environments/environment';
import { HotelResponseI } from '../../models/Hotel';
import { RoomTypeResponseI } from '../../models/RoomType';
import { ServiceResponseI } from '../../models/Service';
import { PosadaPreset } from '../../tema/posada.preset';
import { CatalogoPage } from './catalogo.page';
import { HotelesPage } from './hoteles.page';
import { ServiciosPage } from './servicios.page';
import { TiposPage } from './tipos.page';

describe('Páginas del módulo Catálogo', () => {
  let httpTesting: HttpTestingController;

  function configurarBase<T>(componente: Type<T>) {
    TestBed.configureTestingModule({
      imports: [componente],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideAnimationsAsync('noop'),
        providePrimeNG({ theme: { preset: PosadaPreset, options: { darkModeSelector: false } } }),
        ConfirmationService,
        MessageService
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(componente);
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

  it('CatalogoPage renderiza las 5 pestañas del catálogo', () => {
    const fixture = configurarBase(CatalogoPage);
    const host = fixture.nativeElement as HTMLElement;
    const enlaces = Array.from(host.querySelectorAll('.catalogo-tabs a')).map((a) =>
      a.textContent?.trim()
    );
    expect(enlaces).toEqual(['Hoteles', 'Tipos', 'Temporadas', 'Tarifas', 'Servicios']);
  });

  it('HotelesPage crea un hotel y muestra errores 400 de campo del servidor', () => {
    const hoteles: HotelResponseI[] = [
      {
        id: 1,
        name: 'Hotel Los Almendros',
        address: 'Calle 1 # 7-42',
        city: 'Riohacha',
        country: 'Colombia',
        phone: '+57 315 555 0100',
        stars: 3,
        status: 'ACTIVE'
      }
    ];
    const fixture = configurarBase(HotelesPage);
    httpTesting.expectOne(`${environment.apiUrl}/hotels`).flush(hoteles);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Hotel Los Almendros');

    const btnNuevo = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nuevo hotel')
    ) as HTMLButtonElement;
    btnNuevo.click();
    fixture.detectChanges();

    (host.querySelector('#hotel-name') as HTMLInputElement).value = 'Hotel Nuevo';
    host.querySelector('#hotel-name')?.dispatchEvent(new Event('input'));
    (host.querySelector('#hotel-address') as HTMLInputElement).value = 'Cra 2 # 3-4';
    host.querySelector('#hotel-address')?.dispatchEvent(new Event('input'));
    (host.querySelector('#hotel-city') as HTMLInputElement).value = 'Santa Marta';
    host.querySelector('#hotel-city')?.dispatchEvent(new Event('input'));
    (host.querySelector('#hotel-country') as HTMLInputElement).value = 'Colombia';
    host.querySelector('#hotel-country')?.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (host.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postReq = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/hotels` && r.method === 'POST'
    );
    postReq.flush(
      { error: 'Datos inválidos', fields: { stars: 'Las estrellas deben estar entre 1 y 5' } },
      { status: 400, statusText: 'Bad Request' }
    );
    fixture.detectChanges();

    expect(host.textContent).toContain('Las estrellas deben estar entre 1 y 5');
  });

  it('HotelesPage muestra error de carga con botón Reintentar, edita y desactiva con confirmación', () => {
    const hoteles: HotelResponseI[] = [
      {
        id: 1,
        name: 'Hotel Los Almendros',
        address: 'Calle 1 # 7-42',
        city: 'Riohacha',
        country: 'Colombia',
        phone: '+57 315 555 0100',
        stars: 3,
        status: 'ACTIVE'
      }
    ];
    const fixture = configurarBase(HotelesPage);
    httpTesting
      .expectOne(`${environment.apiUrl}/hotels`)
      .flush({ error: 'Fallo temporal del servidor' }, { status: 500, statusText: 'Error' });
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Fallo temporal del servidor');

    const btnReintentar = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reintentar')
    ) as HTMLButtonElement;
    btnReintentar.click();
    httpTesting.expectOne(`${environment.apiUrl}/hotels`).flush(hoteles);
    fixture.detectChanges();

    (host.querySelector('button[aria-label="Editar Hotel Los Almendros"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const nombre = host.querySelector('#hotel-name') as HTMLInputElement;
    nombre.value = 'Hotel Almendros Real';
    nombre.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (host.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const patchReq = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/hotels/1` && r.method === 'PATCH'
    );
    expect(patchReq.request.body.name).toBe('Hotel Almendros Real');
    patchReq.flush({ ...hoteles[0], name: 'Hotel Almendros Real' });

    for (const r of httpTesting.match((req) => req.url === `${environment.apiUrl}/hotels` && req.method === 'GET')) {
      r.flush([{ ...hoteles[0], name: 'Hotel Almendros Real' }]);
    }
    fixture.detectChanges();

    const confirmationService = TestBed.inject(ConfirmationService);
    spyOn(confirmationService, 'confirm').and.callFake((conf: Confirmation) => {
      conf.accept?.();
      return confirmationService;
    });

    (host.querySelector('button[aria-label="Desactivar Hotel Almendros Real"]') as HTMLButtonElement).click();
    httpTesting
      .expectOne((r) => r.url === `${environment.apiUrl}/hotels/1` && r.method === 'DELETE')
      .flush(null, { status: 204, statusText: 'No Content' });
  });

  it('TiposPage filtra por desayuno y desactiva con confirmación', () => {
    const tipos: RoomTypeResponseI[] = [
      {
        id: 1,
        name: 'Sencilla',
        description: 'Básica',
        max_people: 2,
        includes_breakfast: false,
        status: 'ACTIVE'
      },
      {
        id: 2,
        name: 'Suite',
        description: 'Con desayuno',
        max_people: 2,
        includes_breakfast: true,
        status: 'ACTIVE'
      }
    ];
    const fixture = configurarBase(TiposPage);
    httpTesting.expectOne(`${environment.apiUrl}/room-types`).flush(tipos);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const btnConDesayuno = Array.from(host.querySelectorAll('.filtro-pill')).find(
      (b) => b.textContent?.trim() === 'Con desayuno'
    ) as HTMLButtonElement;
    btnConDesayuno.click();
    fixture.detectChanges();

    const filas = host.querySelectorAll('tbody tr');
    expect(filas.length).toBe(1);
    expect(filas[0].textContent).toContain('Suite');

    const confirmationService = TestBed.inject(ConfirmationService);
    spyOn(confirmationService, 'confirm').and.callFake((conf: Confirmation) => {
      conf.accept?.();
      return confirmationService;
    });

    (host.querySelector('button[aria-label="Desactivar Suite"]') as HTMLButtonElement).click();
    httpTesting
      .expectOne((r) => r.url === `${environment.apiUrl}/room-types/2` && r.method === 'DELETE')
      .flush(null, { status: 204, statusText: 'No Content' });
  });

  it('TiposPage crea un nuevo tipo de habitación', () => {
    const fixture = configurarBase(TiposPage);
    httpTesting.expectOne(`${environment.apiUrl}/room-types`).flush([]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const btnNuevo = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nuevo tipo')
    ) as HTMLButtonElement;
    btnNuevo.click();
    fixture.detectChanges();

    const nombre = host.querySelector('#tipo-name') as HTMLInputElement;
    const capacidad = host.querySelector('#tipo-max-people') as HTMLInputElement;
    nombre.value = 'Familiar';
    nombre.dispatchEvent(new Event('input'));
    capacidad.value = '4';
    capacidad.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (host.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postReq = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/room-types` && r.method === 'POST'
    );
    expect(postReq.request.body).toEqual({
      name: 'Familiar',
      max_people: 4,
      includes_breakfast: false,
      description: ''
    });
    postReq.flush({ id: 5, ...postReq.request.body, status: 'ACTIVE' });
  });

  it('ServiciosPage filtra por categoría y crea un servicio', () => {
    const servicios: ServiceResponseI[] = [
      {
        id: 1,
        name: 'Desayuno',
        description: 'Restaurante',
        price: 25000,
        category: 'Alimentación',
        status: 'ACTIVE'
      },
      {
        id: 2,
        name: 'Lavandería',
        description: 'Carga',
        price: 38000,
        category: 'Lavandería',
        status: 'ACTIVE'
      }
    ];
    const fixture = configurarBase(ServiciosPage);
    httpTesting.expectOne(`${environment.apiUrl}/services`).flush(servicios);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const btnCat = Array.from(host.querySelectorAll('.filtro-pill')).find(
      (b) => b.textContent?.trim() === 'Alimentación'
    ) as HTMLButtonElement;
    btnCat.click();
    fixture.detectChanges();

    expect(host.querySelectorAll('tbody tr').length).toBe(1);

    const btnNuevo = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nuevo servicio')
    ) as HTMLButtonElement;
    btnNuevo.click();
    fixture.detectChanges();

    (host.querySelector('#servicio-name') as HTMLInputElement).value = 'Parqueadero';
    host.querySelector('#servicio-name')?.dispatchEvent(new Event('input'));
    (host.querySelector('#servicio-price') as HTMLInputElement).value = '15000';
    host.querySelector('#servicio-price')?.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (host.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const postReq = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/services` && r.method === 'POST'
    );
    expect(postReq.request.body).toEqual({
      name: 'Parqueadero',
      price: 15000,
      description: ''
    });
    postReq.flush({ id: 3, name: 'Parqueadero', price: 15000, description: '', status: 'ACTIVE' });
  });

  it('ServiciosPage desactiva un servicio con confirmación', () => {
    const servicios: ServiceResponseI[] = [
      {
        id: 1,
        name: 'Desayuno',
        description: 'Restaurante',
        price: 25000,
        category: 'Alimentación',
        status: 'ACTIVE'
      }
    ];
    const fixture = configurarBase(ServiciosPage);
    httpTesting.expectOne(`${environment.apiUrl}/services`).flush(servicios);
    fixture.detectChanges();

    const confirmationService = TestBed.inject(ConfirmationService);
    spyOn(confirmationService, 'confirm').and.callFake((conf: Confirmation) => {
      conf.accept?.();
      return confirmationService;
    });

    const host = fixture.nativeElement as HTMLElement;
    (host.querySelector('button[aria-label="Desactivar Desayuno"]') as HTMLButtonElement).click();
    httpTesting
      .expectOne((r) => r.url === `${environment.apiUrl}/services/1` && r.method === 'DELETE')
      .flush(null, { status: 204, statusText: 'No Content' });
  });
});
