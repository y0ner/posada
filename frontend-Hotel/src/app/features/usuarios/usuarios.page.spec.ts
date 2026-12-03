import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UserI } from '../../models/auth';
import { HotelResponseI } from '../../models/Hotel';
import { AuthService } from '../../services/auth.service';
import { PosadaPreset } from '../../tema/posada.preset';
import { RolItem, UsuarioItem } from './usuarios.api';
import { UsuariosPage } from './usuarios.page';

const ROLES_PRUEBA: RolItem[] = [
  { id: 1, name: 'admin', is_active: 'ACTIVE' },
  { id: 2, name: 'recepcion', is_active: 'ACTIVE' }
];

const HOTELES_PRUEBA: HotelResponseI[] = [
  {
    id: 1,
    name: 'Hotel Los Almendros',
    address: 'Calle 1 # 7-42',
    city: 'Riohacha',
    country: 'Colombia',
    phone: '+57 315 555 0100',
    stars: 3,
    status: 'ACTIVE'
  },
  {
    id: 2,
    name: 'Posada del Cabo',
    address: 'Carrera 4 # 10-12',
    city: 'Santa Marta',
    country: 'Colombia',
    phone: '+57 315 555 0199',
    stars: 4,
    status: 'ACTIVE'
  }
];

const USUARIO_ACTUAL: UserI = {
  id: 1,
  username: 'Carlos Cotes',
  email: 'admin@posada.demo',
  hotel_id: 1,
  roles: ['admin'],
  status: 'ACTIVE',
  hotel: { id: 1, name: 'Hotel Los Almendros' }
};

const USUARIOS_ACTIVOS: UsuarioItem[] = [
  {
    id: 1,
    username: 'Carlos Cotes',
    email: 'admin@posada.demo',
    hotel_id: 1,
    roles: ['admin'],
    status: 'ACTIVE',
    hotel: { id: 1, name: 'Hotel Los Almendros' }
  },
  {
    id: 2,
    username: 'Laura Ríos',
    email: 'recepcion@posada.demo',
    hotel_id: 1,
    roles: ['recepcion'],
    status: 'ACTIVE',
    hotel: { id: 1, name: 'Hotel Los Almendros' }
  }
];

const USUARIOS_INACTIVOS: UsuarioItem[] = [
  {
    id: 3,
    username: 'Sofía Mendoza',
    email: 'sofia@posada.demo',
    hotel_id: 2,
    roles: ['recepcion'],
    status: 'INACTIVE',
    hotel: { id: 2, name: 'Posada del Cabo' }
  }
];

function crearAuthStub(usuario: UserI) {
  const currentUser$ = new BehaviorSubject<UserI | null>(usuario);
  const currentHotel$ = new BehaviorSubject<number | null>(usuario.hotel_id);

  return {
    currentUser$: currentUser$.asObservable(),
    currentHotel$: currentHotel$.asObservable(),
    getCurrentUser: () => currentUser$.value,
    getCurrentHotel: () => currentHotel$.value,
    hasRole: (rol: string) => currentUser$.value?.roles.includes(rol) ?? false,
    setCurrentHotel: jasmine.createSpy('setCurrentHotel')
  };
}

describe('UsuariosPage', () => {
  let httpTesting: HttpTestingController;
  let fixture: ComponentFixture<UsuariosPage>;
  let confirmationService: ConfirmationService;
  let messageService: MessageService;

  function responderCargaInicial(
    usuarios: UsuarioItem[] = USUARIOS_ACTIVOS,
    roles: RolItem[] = ROLES_PRUEBA,
    hoteles: HotelResponseI[] = HOTELES_PRUEBA
  ): void {
    const reqRoles = httpTesting.expectOne(`${environment.apiUrl}/roles`);
    reqRoles.flush(roles);

    const reqHotels = httpTesting.expectOne(`${environment.apiUrl}/hotels`);
    reqHotels.flush(hoteles);

    const reqUsers = httpTesting.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/users` && req.params.get('status') === 'ACTIVE'
    );
    reqUsers.flush(usuarios);

    fixture.detectChanges();
  }

  function configurar(conCargaInicial = true) {
    TestBed.configureTestingModule({
      imports: [UsuariosPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideAnimationsAsync(),
        providePrimeNG({ theme: { preset: PosadaPreset, options: { darkModeSelector: false } } }),
        ConfirmationService,
        MessageService,
        { provide: AuthService, useValue: crearAuthStub(USUARIO_ACTUAL) }
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    confirmationService = TestBed.inject(ConfirmationService);
    messageService = TestBed.inject(MessageService);
    fixture = TestBed.createComponent(UsuariosPage);
    fixture.detectChanges();

    if (conCargaInicial) {
      responderCargaInicial();
    }
  }

  afterEach(() => {
    httpTesting.verify();
  });

  it('renderiza la lista de cuentas y oculta desactivar para el usuario actual', () => {
    configurar();
    const host = fixture.nativeElement as HTMLElement;
    const filas = Array.from(host.querySelectorAll('tbody tr'));

    expect(filas.length).toBe(2);
    expect(host.textContent).toContain('Carlos Cotes');
    expect(host.textContent).toContain('Laura Ríos');
    expect(host.textContent).toContain('Hotel Los Almendros');
    expect(host.textContent).toContain('Administrador');
    expect(host.textContent).toContain('Recepción');

    const filaActual = filas[0];
    expect(filaActual.textContent).toContain('Tu cuenta');
    expect(
      filaActual.querySelector('button[aria-label="Desactivar a Carlos Cotes"]')
    ).toBeNull();
    expect(
      filaActual.querySelector('button[aria-label="Editar a Carlos Cotes"]')
    ).not.toBeNull();

    const filaOtro = filas[1];
    expect(
      filaOtro.querySelector('button[aria-label="Desactivar a Laura Ríos"]')
    ).not.toBeNull();
  });

  it('muestra error del servidor y permite reintentar cuando falla la carga', () => {
    configurar(false);

    httpTesting.expectOne(`${environment.apiUrl}/roles`).flush(ROLES_PRUEBA);
    httpTesting.expectOne(`${environment.apiUrl}/hotels`).flush(HOTELES_PRUEBA);
    const reqError = httpTesting.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/users` && req.params.get('status') === 'ACTIVE'
    );
    reqError.flush({ error: 'Permisos insuficientes' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Permisos insuficientes');

    const botonReintentar = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reintentar')
    );
    expect(botonReintentar).toBeDefined();
    botonReintentar?.click();
    fixture.detectChanges();

    responderCargaInicial();
    expect(host.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('filtra por rol, texto de búsqueda y estado de cuenta', () => {
    configurar();
    const host = fixture.nativeElement as HTMLElement;

    const pillRecepcion = Array.from(host.querySelectorAll('.filtro-pill')).find(
      (btn) => btn.textContent?.trim() === 'Recepción'
    ) as HTMLButtonElement;
    pillRecepcion.click();
    fixture.detectChanges();

    expect(host.querySelectorAll('tbody tr').length).toBe(1);
    expect(host.textContent).toContain('Laura Ríos');

    const buscador = host.querySelector('#buscar-usuario') as HTMLInputElement;
    buscador.value = 'inexistente';
    buscador.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(host.querySelectorAll('tbody tr').length).toBe(0);
    expect(host.textContent).toContain('No hay cuentas que coincidan con los filtros aplicados.');

    const limpiarBtn = host.querySelector('.usuarios-limpiar-btn') as HTMLButtonElement;
    limpiarBtn.click();
    fixture.detectChanges();
    expect(host.querySelectorAll('tbody tr').length).toBe(2);

    const pillInactivos = Array.from(host.querySelectorAll('.filtro-pill')).find(
      (btn) => btn.textContent?.trim() === 'Inactivos'
    ) as HTMLButtonElement;
    pillInactivos.click();
    fixture.detectChanges();

    const reqInactivos = httpTesting.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/users` && req.params.get('status') === 'INACTIVE'
    );
    reqInactivos.flush(USUARIOS_INACTIVOS);
    fixture.detectChanges();

    expect(host.querySelectorAll('tbody tr').length).toBe(1);
    expect(host.textContent).toContain('Sofía Mendoza');
    expect(host.textContent).toContain('Inactivo');
  });

  it('crea un usuario enviando roles por nombre y mapea errores 400 y 409 en cada campo', () => {
    configurar();
    const toastSpy = spyOn(messageService, 'add');
    const host = fixture.nativeElement as HTMLElement;

    const btnNuevo = host.querySelector('.usuarios-nuevo-btn') as HTMLButtonElement;
    btnNuevo.click();
    fixture.detectChanges();

    const usernameInput = host.querySelector('#usuario-username') as HTMLInputElement;
    const emailInput = host.querySelector('#usuario-email') as HTMLInputElement;
    const passwordInput = host.querySelector('#usuario-password') as HTMLInputElement;
    const checkboxes = Array.from(
      host.querySelectorAll('.rol-checkbox')
    ) as HTMLInputElement[];

    usernameInput.value = 'Mateo Solano';
    usernameInput.dispatchEvent(new Event('input'));
    emailInput.value = 'mateo@posada.demo';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = 'secreta123';
    passwordInput.dispatchEvent(new Event('input'));

    // Segundo checkbox corresponde a 'recepcion'
    checkboxes[1].click();
    fixture.detectChanges();

    const form = host.querySelector('.usuario-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req409 = httpTesting.expectOne(`${environment.apiUrl}/users`);
    expect(req409.request.method).toBe('POST');
    expect(req409.request.body).toEqual({
      username: 'Mateo Solano',
      email: 'mateo@posada.demo',
      password: 'secreta123',
      hotel_id: 1,
      roles: ['recepcion']
    });
    req409.flush(
      { error: 'Ya existe un usuario con ese correo' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    expect(host.textContent).toContain('Ya existe un usuario con ese correo');

    emailInput.value = 'mateo.nuevo@posada.demo';
    emailInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req400 = httpTesting.expectOne(`${environment.apiUrl}/users`);
    req400.flush(
      {
        error: 'Datos inválidos',
        fields: { username: 'Nombre ya ocupado en este hotel' }
      },
      { status: 400, statusText: 'Bad Request' }
    );
    fixture.detectChanges();
    expect(host.textContent).toContain('Nombre ya ocupado en este hotel');

    usernameInput.value = 'Mateo Nuevo';
    usernameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const reqCreate = httpTesting.expectOne(`${environment.apiUrl}/users`);
    reqCreate.flush({
      id: 4,
      username: 'Mateo Nuevo',
      email: 'mateo.nuevo@posada.demo',
      hotel_id: 1,
      roles: ['recepcion'],
      status: 'ACTIVE',
      hotel: { id: 1, name: 'Hotel Los Almendros' }
    });

    const reqRecarga = httpTesting.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/users` && req.params.get('status') === 'ACTIVE'
    );
    reqRecarga.flush(USUARIOS_ACTIVOS);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({ severity: 'success', summary: 'Usuario creado' })
    );
  });

  it('al editar no envía password si queda vacía y envía roles por nombre', () => {
    configurar();
    const toastSpy = spyOn(messageService, 'add');
    const host = fixture.nativeElement as HTMLElement;

    const btnEditar = host.querySelector(
      'button[aria-label="Editar a Laura Ríos"]'
    ) as HTMLButtonElement;
    btnEditar.click();
    fixture.detectChanges();

    expect(host.textContent).toContain('Dejar vacía para no cambiarla');

    const usernameInput = host.querySelector('#usuario-username') as HTMLInputElement;
    usernameInput.value = 'Laura Ríos Editada';
    usernameInput.dispatchEvent(new Event('input'));

    // Agregar rol 'admin' (primer checkbox) manteniendo 'recepcion'
    const checkboxes = Array.from(
      host.querySelectorAll('.rol-checkbox')
    ) as HTMLInputElement[];
    checkboxes[0].click();
    fixture.detectChanges();

    const form = host.querySelector('.usuario-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const reqUpdate = httpTesting.expectOne(`${environment.apiUrl}/users/2`);
    expect(reqUpdate.request.method).toBe('PATCH');
    expect('password' in reqUpdate.request.body).toBeFalse();
    expect(reqUpdate.request.body).toEqual({
      username: 'Laura Ríos Editada',
      email: 'recepcion@posada.demo',
      hotel_id: 1,
      roles: ['recepcion', 'admin'],
      status: 'ACTIVE'
    });
    reqUpdate.flush({
      ...USUARIOS_ACTIVOS[1],
      username: 'Laura Ríos Editada',
      roles: ['recepcion', 'admin']
    });

    const reqRecarga = httpTesting.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/users` && req.params.get('status') === 'ACTIVE'
    );
    reqRecarga.flush(USUARIOS_ACTIVOS);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({ severity: 'success', summary: 'Usuario actualizado' })
    );
  });

  it('al editar incluye password cuando el administrador escribe una nueva clave', () => {
    configurar();
    const host = fixture.nativeElement as HTMLElement;

    const btnEditar = host.querySelector(
      'button[aria-label="Editar a Laura Ríos"]'
    ) as HTMLButtonElement;
    btnEditar.click();
    fixture.detectChanges();

    const passwordInput = host.querySelector('#usuario-password') as HTMLInputElement;
    passwordInput.value = 'nueva-clave-99';
    passwordInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = host.querySelector('.usuario-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const reqUpdate = httpTesting.expectOne(`${environment.apiUrl}/users/2`);
    expect(reqUpdate.request.method).toBe('PATCH');
    expect(reqUpdate.request.body.password).toBe('nueva-clave-99');
    reqUpdate.flush(USUARIOS_ACTIVOS[1]);

    httpTesting
      .expectOne(
        (req) =>
          req.url === `${environment.apiUrl}/users` && req.params.get('status') === 'ACTIVE'
      )
      .flush(USUARIOS_ACTIVOS);
  });

  it('pide confirmación antes de desactivar a otro usuario y recarga al aceptar', () => {
    configurar();
    const toastSpy = spyOn(messageService, 'add');
    const host = fixture.nativeElement as HTMLElement;

    const confirmSpy = spyOn(confirmationService, 'confirm').and.callFake(
      (confirmacion: Confirmation) => {
        confirmacion.reject?.();
        return confirmationService;
      }
    );

    const btnDesactivar = host.querySelector(
      'button[aria-label="Desactivar a Laura Ríos"]'
    ) as HTMLButtonElement;
    btnDesactivar.click();
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    httpTesting.expectNone(`${environment.apiUrl}/users/2`);

    confirmSpy.and.callFake((confirmacion: Confirmation) => {
      confirmacion.accept?.();
      return confirmationService;
    });

    btnDesactivar.click();
    const reqDelete = httpTesting.expectOne(`${environment.apiUrl}/users/2`);
    expect(reqDelete.request.method).toBe('DELETE');
    reqDelete.flush(null, { status: 204, statusText: 'No Content' });

    const reqRecarga = httpTesting.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/users` && req.params.get('status') === 'ACTIVE'
    );
    reqRecarga.flush([USUARIOS_ACTIVOS[0]]);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({ severity: 'success', summary: 'Usuario desactivado' })
    );
    expect(host.querySelectorAll('tbody tr').length).toBe(1);
  });
});
