import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { BehaviorSubject, of } from 'rxjs';
import { environment } from '../../environments/environment';
import { REINICIO_DEMO, ReinicioDemo } from '../core/demo/demo.contrato';
import { UserI } from '../models/auth';
import { HotelResponseI } from '../models/Hotel';
import { AuthService } from '../services/auth.service';
import { PosadaPreset } from '../tema/posada.preset';
import { CarcasaComponent } from './carcasa.component';
import { MODO_DEMO } from './modo-demo.token';

const HOTELES_PRUEBA: HotelResponseI[] = [
  {
    id: 1,
    name: 'Hotel Los Almendros',
    address: 'Cra 1 # 2-3',
    city: 'Riohacha',
    country: 'Colombia',
    phone: '3000000000',
    stars: 4,
    status: 'ACTIVE'
  },
  {
    id: 2,
    name: 'Posada del Cabo',
    address: 'Calle 5 # 10',
    city: 'Santa Marta',
    country: 'Colombia',
    phone: '3000000001',
    stars: 4,
    status: 'ACTIVE'
  }
];

function crearAuthStub(roles: string[]) {
  const user: UserI = {
    id: 1,
    username: roles.includes('admin') ? 'Carlos Cotes' : 'Laura Ríos',
    email: roles.includes('admin') ? 'admin@posada.demo' : 'recepcion@posada.demo',
    hotel_id: 1,
    roles,
    status: 'ACTIVE',
    hotel: { id: 1, name: 'Hotel Los Almendros' }
  };
  const currentUser$ = new BehaviorSubject<UserI | null>(user);
  const currentHotel$ = new BehaviorSubject<number | null>(user.hotel_id);

  return {
    currentUser$: currentUser$.asObservable(),
    currentHotel$: currentHotel$.asObservable(),
    getCurrentUser: () => currentUser$.value,
    getCurrentHotel: () => currentHotel$.value,
    hasRole: (rol: string) => user.roles.includes(rol),
    setCurrentHotel: jasmine
      .createSpy('setCurrentHotel')
      .and.callFake((id: number) => currentHotel$.next(id)),
    logout: jasmine.createSpy('logout').and.returnValue(of(void 0)),
    isLoggedIn: () => true
  };
}

describe('CarcasaComponent', () => {
  let httpTesting: HttpTestingController;

  function configurar(opciones: { roles: string[]; esDemo: boolean; reinicio?: ReinicioDemo }) {
    const proveedoresExtra = opciones.reinicio
      ? [{ provide: REINICIO_DEMO, useValue: opciones.reinicio }]
      : [];

    TestBed.configureTestingModule({
      imports: [CarcasaComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideAnimationsAsync(),
        providePrimeNG({ theme: { preset: PosadaPreset, options: { darkModeSelector: false } } }),
        ConfirmationService,
        MessageService,
        { provide: AuthService, useValue: crearAuthStub(opciones.roles) },
        { provide: MODO_DEMO, useValue: opciones.esDemo },
        ...proveedoresExtra
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CarcasaComponent);
    fixture.detectChanges();

    const req = httpTesting.expectOne(`${environment.apiUrl}/hotels`);
    req.flush(HOTELES_PRUEBA);
    fixture.detectChanges();

    return fixture;
  }

  afterEach(() => {
    httpTesting.verify();
  });

  it('muestra Usuarios, Catálogo y selector de hotel solo al rol admin', () => {
    const fixture = configurar({ roles: ['admin'], esDemo: false });
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(texto).toContain('Usuarios');
    expect(texto).toContain('Catálogo');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('#selector-hotel-activo')
    ).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('.demo-franja')).toBeNull();
  });

  it('oculta Usuarios, Catálogo y selector de hotel para recepción', () => {
    const fixture = configurar({ roles: ['recepcion'], esDemo: false });
    const host = fixture.nativeElement as HTMLElement;
    const enlaces = Array.from(host.querySelectorAll('.nav-item')).map((el) =>
      el.textContent?.trim()
    );

    expect(enlaces).not.toContain('Usuarios');
    expect(enlaces).not.toContain('Catálogo');
    expect(host.querySelector('#selector-hotel-activo')).toBeNull();
    expect(host.querySelector('.topbar-hotel')?.textContent).toContain('Hotel Los Almendros');
    expect(host.querySelector('.topbar-hotel')?.textContent).toContain('Riohacha');
  });

  it('muestra la franja demo y reinicia tras confirmar cuando MODO_DEMO está activo', () => {
    const reiniciarSpy = jasmine.createSpy('reiniciar');
    const fixture = configurar({
      roles: ['recepcion'],
      esDemo: true,
      reinicio: { reiniciar: reiniciarSpy }
    });

    const host = fixture.nativeElement as HTMLElement;
    const franja = host.querySelector('.demo-franja');
    expect(franja).not.toBeNull();
    expect(franja?.textContent).toContain(
      'Demo con datos ficticios. Los cambios se guardan solo en este navegador.'
    );

    const confirmationService = TestBed.inject(ConfirmationService);
    const confirmSpy = spyOn(confirmationService, 'confirm').and.callFake(
      (confirmacion: Confirmation) => {
        confirmacion.accept?.();
        return confirmationService;
      }
    );

    const boton = franja?.querySelector('button') as HTMLButtonElement | null;
    expect(boton).not.toBeNull();
    boton?.click();

    expect(confirmSpy).toHaveBeenCalled();
    expect(reiniciarSpy).toHaveBeenCalledTimes(1);
  });

  it('incluye el menú inferior en el DOM con las 5 entradas principales', () => {
    const fixture = configurar({ roles: ['admin'], esDemo: false });
    const host = fixture.nativeElement as HTMLElement;
    const menuInferior = host.querySelector('nav.nav-inferior');

    expect(menuInferior).not.toBeNull();

    const enlaces = Array.from(menuInferior?.querySelectorAll('.nav-inferior-item') ?? []).map(
      (el) => ({
        etiqueta: el.textContent?.trim(),
        ruta: el.getAttribute('href')
      })
    );

    expect(enlaces).toEqual([
      { etiqueta: 'Hoy', ruta: '/hoy' },
      { etiqueta: 'Reservas', ruta: '/reservas' },
      { etiqueta: 'Habitaciones', ruta: '/habitaciones' },
      { etiqueta: 'Huéspedes', ruta: '/huespedes' },
      { etiqueta: 'Facturación', ruta: '/facturacion' }
    ]);
    expect(host.querySelector('.topbar-nueva-reserva')?.getAttribute('aria-label')).toBe(
      'Nueva reserva'
    );
  });

  it('incluye Catálogo y Usuarios en el menú de usuario para admin', async () => {
    const fixture = configurar({ roles: ['admin'], esDemo: false });
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const botonUsuario = host.querySelector('.topbar-usuario-btn') as HTMLButtonElement | null;
    expect(botonUsuario).not.toBeNull();
    botonUsuario?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const menu = document.querySelector('.p-menu');
    expect(menu).not.toBeNull();
    expect(menu?.textContent).toContain('Administración');
    expect(menu?.textContent).toContain('Catálogo');
    expect(menu?.textContent).toContain('Usuarios');
    expect(menu?.querySelector('a[href="/catalogo"]')).not.toBeNull();
    expect(menu?.querySelector('a[href="/usuarios"]')).not.toBeNull();
    const elementos = Array.from(menu?.querySelectorAll('[role="menuitem"]') ?? []).map((el) =>
      el.textContent?.trim()
    );
    expect(elementos).toContain('Cerrar sesión');
    fixture.destroy();
  });

  it('oculta Catálogo y Usuarios en el menú de usuario para recepción', async () => {
    const fixture = configurar({ roles: ['recepcion'], esDemo: false });
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const botonUsuario = host.querySelector('.topbar-usuario-btn') as HTMLButtonElement | null;
    expect(botonUsuario).not.toBeNull();
    botonUsuario?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const menu = document.querySelector('.p-menu');
    expect(menu).not.toBeNull();
    expect(menu?.textContent).not.toContain('Administración');
    expect(menu?.textContent).not.toContain('Catálogo');
    expect(menu?.textContent).not.toContain('Usuarios');
    expect(menu?.querySelector('a[href="/catalogo"]')).toBeNull();
    expect(menu?.querySelector('a[href="/usuarios"]')).toBeNull();
    expect(menu?.textContent).toContain('Cerrar sesión');
    fixture.destroy();
  });
});
