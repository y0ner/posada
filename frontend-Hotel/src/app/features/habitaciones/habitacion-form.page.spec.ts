import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { BehaviorSubject, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UserI } from '../../models/auth';
import { RoomResponseI } from '../../models/Room';
import { RoomTypeResponseI } from '../../models/RoomType';
import { AuthService } from '../../services/auth.service';
import { HabitacionFormPage } from './habitacion-form.page';

const TIPOS_PRUEBA: RoomTypeResponseI[] = [
  {
    id: 1,
    name: 'Sencilla',
    description: 'Habitación sencilla',
    max_people: 2,
    includes_breakfast: false,
    status: 'ACTIVE'
  },
  {
    id: 2,
    name: 'Suite',
    description: 'Suite superior',
    max_people: 2,
    includes_breakfast: true,
    status: 'ACTIVE'
  }
];

function crearAuthAdminStub() {
  const user: UserI = {
    id: 1,
    username: 'Carlos Cotes',
    email: 'admin@posada.demo',
    hotel_id: 1,
    roles: ['admin'],
    status: 'ACTIVE',
    hotel: { id: 1, name: 'Hotel Los Almendros' }
  };
  const currentUser$ = new BehaviorSubject<UserI | null>(user);
  const currentHotel$ = new BehaviorSubject<number | null>(1);

  return {
    currentUser$: currentUser$.asObservable(),
    currentHotel$: currentHotel$.asObservable(),
    getCurrentUser: () => currentUser$.value,
    getCurrentHotel: () => currentHotel$.value,
    hasRole: (rol: string) => user.roles.includes(rol),
    setCurrentHotel: (id: number) => currentHotel$.next(id)
  };
}

describe('HabitacionFormPage', () => {
  let httpTesting: HttpTestingController;

  function configurar(idEdicion: string | null) {
    TestBed.configureTestingModule({
      imports: [HabitacionFormPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        MessageService,
        { provide: AuthService, useValue: crearAuthAdminStub() },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap(idEdicion ? { id: idEdicion } : {})),
            snapshot: { paramMap: convertToParamMap(idEdicion ? { id: idEdicion } : {}) }
          }
        }
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HabitacionFormPage);
    fixture.detectChanges();

    httpTesting.expectOne(`${environment.apiUrl}/room-types`).flush(TIPOS_PRUEBA);

    if (idEdicion) {
      const room: RoomResponseI = {
        id: Number(idEdicion),
        number: 208,
        floor: 2,
        capacity: 2,
        description: 'Suite con balcón',
        base_price: 450000,
        available: true,
        hotel_id: 1,
        roomtype_id: 2,
        status: 'ACTIVE',
        roomtype: TIPOS_PRUEBA[1]
      };
      httpTesting.expectOne(`${environment.apiUrl}/rooms/${idEdicion}`).flush(room);
    }

    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    httpTesting.verify();
  });

  function establecerValor(input: HTMLInputElement | HTMLTextAreaElement, valor: string): void {
    input.value = valor;
    input.dispatchEvent(new Event('input'));
  }

  it('envía POST /api/rooms al crear una habitación válida y navega al detalle', () => {
    const fixture = configurar(null);
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    const host = fixture.nativeElement as HTMLElement;
    establecerValor(host.querySelector('#hab-number') as HTMLInputElement, '109');
    establecerValor(host.querySelector('#hab-floor') as HTMLInputElement, '1');

    const select = host.querySelector('#hab-roomtype') as HTMLSelectElement;
    select.value = select.options[1].value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    establecerValor(host.querySelector('#hab-capacity') as HTMLInputElement, '2');
    establecerValor(host.querySelector('#hab-base-price') as HTMLInputElement, '195000');
    establecerValor(
      host.querySelector('#hab-description') as HTMLTextAreaElement,
      'Habitación tranquila'
    );
    fixture.detectChanges();

    const formulario = host.querySelector('form') as HTMLFormElement;
    formulario.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const reqPost = httpTesting.expectOne(`${environment.apiUrl}/rooms`);
    expect(reqPost.request.method).toBe('POST');
    expect(reqPost.request.body).toEqual({
      number: 109,
      floor: 1,
      roomtype_id: 1,
      capacity: 2,
      base_price: 195000,
      description: 'Habitación tranquila',
      available: true,
      hotel_id: 1
    });

    reqPost.flush({
      id: 25,
      ...reqPost.request.body,
      status: 'ACTIVE'
    });

    httpTesting.expectOne(`${environment.apiUrl}/rooms?hotel_id=1`).flush([]);
    expect(navigateSpy).toHaveBeenCalledWith(['/habitaciones', 25]);
  });

  it('muestra errores 400 por campo y error 409 de número repetido en el campo number', () => {
    const fixture = configurar(null);
    const host = fixture.nativeElement as HTMLElement;

    establecerValor(host.querySelector('#hab-number') as HTMLInputElement, '101');
    establecerValor(host.querySelector('#hab-floor') as HTMLInputElement, '1');
    const select = host.querySelector('#hab-roomtype') as HTMLSelectElement;
    select.value = select.options[1].value;
    select.dispatchEvent(new Event('change'));
    establecerValor(host.querySelector('#hab-capacity') as HTMLInputElement, '2');
    establecerValor(host.querySelector('#hab-base-price') as HTMLInputElement, '180000');
    fixture.detectChanges();

    const formulario = host.querySelector('form') as HTMLFormElement;
    formulario.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req400 = httpTesting.expectOne(`${environment.apiUrl}/rooms`);
    req400.flush(
      {
        error: 'Datos inválidos',
        fields: { base_price: 'El precio base no puede ser negativo' }
      },
      { status: 400, statusText: 'Bad Request' }
    );
    fixture.detectChanges();

    expect(host.textContent).toContain('El precio base no puede ser negativo');

    formulario.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req409 = httpTesting.expectOne(`${environment.apiUrl}/rooms`);
    req409.flush(
      { error: 'Ya existe una habitación con el número 101 en este hotel' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    expect(host.textContent).toContain('Ya existe una habitación con el número 101 en este hotel');
  });

  it('carga los datos en modo edición y envía PATCH /api/rooms/:id', () => {
    const fixture = configurar('8');
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Editar habitación 208');

    establecerValor(host.querySelector('#hab-base-price') as HTMLInputElement, '480000');
    fixture.detectChanges();

    const formulario = host.querySelector('form') as HTMLFormElement;
    formulario.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const reqPatch = httpTesting.expectOne(`${environment.apiUrl}/rooms/8`);
    expect(reqPatch.request.method).toBe('PATCH');
    expect(reqPatch.request.body.base_price).toBe(480000);

    reqPatch.flush({
      id: 8,
      ...reqPatch.request.body,
      hotel_id: 1,
      status: 'ACTIVE'
    });

    httpTesting.expectOne(`${environment.apiUrl}/rooms?hotel_id=1`).flush([]);
    expect(navigateSpy).toHaveBeenCalledWith(['/habitaciones', 8]);
  });

  it('muestra errores de campos no mapeados en la alerta general y estado vacío sin tipos', () => {
    const fixture = configurar(null);
    const host = fixture.nativeElement as HTMLElement;

    establecerValor(host.querySelector('#hab-number') as HTMLInputElement, '105');
    establecerValor(host.querySelector('#hab-floor') as HTMLInputElement, '1');
    const select = host.querySelector('#hab-roomtype') as HTMLSelectElement;
    select.value = select.options[1].value;
    select.dispatchEvent(new Event('change'));
    establecerValor(host.querySelector('#hab-capacity') as HTMLInputElement, '2');
    establecerValor(host.querySelector('#hab-base-price') as HTMLInputElement, '200000');
    fixture.detectChanges();

    const formulario = host.querySelector('form') as HTMLFormElement;
    formulario.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpTesting
      .expectOne(`${environment.apiUrl}/rooms`)
      .flush(
        { error: 'Datos inválidos', fields: { hotel_id: 'El hotel es inválido' } },
        { status: 400, statusText: 'Bad Request' }
      );
    fixture.detectChanges();

    expect(host.querySelector('.mensaje-error--general')?.textContent).toContain(
      'El hotel es inválido'
    );
  });

  it('muestra estado vacío cuando no hay tipos de habitación activos', () => {
    TestBed.configureTestingModule({
      imports: [HabitacionFormPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        MessageService,
        { provide: AuthService, useValue: crearAuthAdminStub() },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({})),
            snapshot: { paramMap: convertToParamMap({}) }
          }
        }
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HabitacionFormPage);
    fixture.detectChanges();

    httpTesting.expectOne(`${environment.apiUrl}/room-types`).flush([]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('ui-vacio')?.textContent).toContain(
      'No hay tipos de habitación activos disponibles.'
    );
  });
});
