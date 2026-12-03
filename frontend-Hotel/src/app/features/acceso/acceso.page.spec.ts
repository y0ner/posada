import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { CREDENCIALES_DEMO } from '../../core/demo/demo.contrato';
import { AuthService } from '../../services/auth.service';
import { MODO_DEMO } from '../../shell/modo-demo.token';
import { AccesoPage } from './acceso.page';

describe('AccesoPage', () => {
  let httpTesting: HttpTestingController;

  function configurar(esDemo: boolean) {
    TestBed.configureTestingModule({
      imports: [AccesoPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: MODO_DEMO, useValue: esDemo }
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AccesoPage);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    httpTesting.verify();
    TestBed.inject(AuthService).clearSession();
  });

  it('oculta los accesos demo cuando MODO_DEMO es false', () => {
    const fixture = configurar(false);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.acceso-demo')).toBeNull();
  });

  it('rellena y envía la credencial demo seleccionada y navega a /hoy', () => {
    const fixture = configurar(true);
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    const host = fixture.nativeElement as HTMLElement;
    const botonesDemo = Array.from(
      host.querySelectorAll('.acceso-demo-btn')
    ) as HTMLButtonElement[];

    expect(botonesDemo.length).toBe(CREDENCIALES_DEMO.length);
    expect(botonesDemo[0].textContent).toContain('Entrar como Administración');
    expect(botonesDemo[1].textContent).toContain('Entrar como Recepción');

    botonesDemo[1].click();
    fixture.detectChanges();

    const emailInput = host.querySelector('#acceso-email') as HTMLInputElement;
    const passwordInput = host.querySelector('#acceso-password') as HTMLInputElement;
    expect(emailInput.value).toBe(CREDENCIALES_DEMO[1].email);
    expect(passwordInput.value).toBe(CREDENCIALES_DEMO[1].password);

    const req = httpTesting.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      email: CREDENCIALES_DEMO[1].email,
      password: CREDENCIALES_DEMO[1].password
    });

    req.flush({
      accessToken: 'token-acceso',
      refreshToken: 'token-refresco',
      user: {
        id: 2,
        username: 'Laura Ríos',
        email: CREDENCIALES_DEMO[1].email,
        hotel_id: 1,
        roles: ['recepcion'],
        status: 'ACTIVE',
        hotel: { id: 1, name: 'Hotel Los Almendros' }
      }
    });

    expect(navigateSpy).toHaveBeenCalledWith(['/hoy']);
  });

  it('muestra el error del servidor en el campo correspondiente', () => {
    const fixture = configurar(false);
    const host = fixture.nativeElement as HTMLElement;

    const emailInput = host.querySelector('#acceso-email') as HTMLInputElement;
    const passwordInput = host.querySelector('#acceso-password') as HTMLInputElement;
    emailInput.value = 'usuario@posada.test';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = 'clave-erronea';
    passwordInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const formulario = host.querySelector('form') as HTMLFormElement;
    formulario.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req = httpTesting.expectOne(`${environment.apiUrl}/auth/login`);
    req.flush(
      { error: 'Datos inválidos', fields: { email: 'Correo no registrado' } },
      { status: 400, statusText: 'Bad Request' }
    );
    fixture.detectChanges();

    expect(host.textContent).toContain('Correo no registrado');
  });
});
