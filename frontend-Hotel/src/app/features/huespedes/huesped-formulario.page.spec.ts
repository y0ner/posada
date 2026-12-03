import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';
import { HuespedFormularioPage } from './huesped-formulario.page';

describe('HuespedFormularioPage', () => {
  let httpTesting: HttpTestingController;

  function configurar(idParam: string | null = null) {
    const mapa = idParam ? convertToParamMap({ id: idParam }) : convertToParamMap({});

    TestBed.configureTestingModule({
      imports: [HuespedFormularioPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        MessageService,
        ConfirmationService,
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(mapa),
            snapshot: { paramMap: mapa }
          }
        }
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HuespedFormularioPage);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    httpTesting.verify();
    TestBed.inject(AuthService).clearSession();
  });

  it('crea un huésped enviando null en campos opcionales vacíos y navega a su ficha', () => {
    const fixture = configurar(null);
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    const host = fixture.nativeElement as HTMLElement;
    const setValor = (selector: string, valor: string) => {
      const input = host.querySelector(selector) as HTMLInputElement;
      input.value = valor;
      input.dispatchEvent(new Event('input'));
    };

    setValor('#huesped-nombre', 'Laura');
    setValor('#huesped-apellido', 'Mendoza');
    setValor('#huesped-documento', 'CC-998877');
    fixture.detectChanges();

    const form = host.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req = httpTesting.expectOne(`${environment.apiUrl}/clients`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      first_name: 'Laura',
      last_name: 'Mendoza',
      document: 'CC-998877',
      phone: null,
      email: null,
      nationality: null
    });

    req.flush({
      id: 45,
      first_name: 'Laura',
      last_name: 'Mendoza',
      document: 'CC-998877',
      phone: null,
      email: null,
      nationality: null,
      hotel_id: 1,
      status: 'ACTIVE'
    });

    expect(navigateSpy).toHaveBeenCalledWith(['/huespedes', 45]);
  });

  it('muestra el error 409 de documento repetido directamente en el campo documento', () => {
    const fixture = configurar(null);
    const host = fixture.nativeElement as HTMLElement;

    const setValor = (selector: string, valor: string) => {
      const input = host.querySelector(selector) as HTMLInputElement;
      input.value = valor;
      input.dispatchEvent(new Event('input'));
    };

    setValor('#huesped-nombre', 'Ana');
    setValor('#huesped-apellido', 'Barros');
    setValor('#huesped-documento', 'CC-1045612890');
    fixture.detectChanges();

    const form = host.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const req = httpTesting.expectOne(`${environment.apiUrl}/clients`);
    req.flush(
      { error: 'Ya existe un cliente con el documento CC-1045612890 en este hotel' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    const inputDocumento = host.querySelector('#huesped-documento') as HTMLInputElement;
    expect(inputDocumento.classList.contains('input--error')).toBeTrue();
    expect(inputDocumento.getAttribute('aria-invalid')).toBe('true');

    const campoDocumento = inputDocumento.closest('ui-campo');
    expect(campoDocumento?.textContent).toContain(
      'Ya existe un cliente con el documento CC-1045612890 en este hotel'
    );

    setValor('#huesped-documento', 'CC-1045612899');
    fixture.detectChanges();
    expect(inputDocumento.classList.contains('input--error')).toBeFalse();
  });

  it('valida el correo solo cuando el usuario escribe un valor', () => {
    const fixture = configurar(null);
    const host = fixture.nativeElement as HTMLElement;

    const inputCorreo = host.querySelector('#huesped-correo') as HTMLInputElement;
    inputCorreo.value = 'correo-malo';
    inputCorreo.dispatchEvent(new Event('input'));
    inputCorreo.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    const campoCorreo = inputCorreo.closest('ui-campo');
    expect(campoCorreo?.textContent).toContain('Ingresa un correo electrónico válido.');

    inputCorreo.value = '';
    inputCorreo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(inputCorreo.classList.contains('input--error')).toBeFalse();
  });

  it('carga los datos existentes en modo edición y envía PATCH al guardar', () => {
    const fixture = configurar('7');
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    httpTesting.expectOne(`${environment.apiUrl}/clients/7`).flush({
      id: 7,
      first_name: 'Carlos',
      last_name: 'Gómez',
      document: 'CC-777',
      phone: '+57 300 000 0000',
      email: 'carlos@posada.demo',
      nationality: 'Colombia',
      hotel_id: 1,
      status: 'ACTIVE'
    });
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const inputTelefono = host.querySelector('#huesped-telefono') as HTMLInputElement;
    expect(inputTelefono.value).toBe('+57 300 000 0000');

    inputTelefono.value = '+57 300 111 2222';
    inputTelefono.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = host.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const reqPatch = httpTesting.expectOne(`${environment.apiUrl}/clients/7`);
    expect(reqPatch.request.method).toBe('PATCH');
    expect(reqPatch.request.body.phone).toBe('+57 300 111 2222');

    reqPatch.flush({
      id: 7,
      first_name: 'Carlos',
      last_name: 'Gómez',
      document: 'CC-777',
      phone: '+57 300 111 2222',
      email: 'carlos@posada.demo',
      nationality: 'Colombia',
      hotel_id: 1,
      status: 'ACTIVE'
    });

    expect(navigateSpy).toHaveBeenCalledWith(['/huespedes', 7]);
  });

  it('asigna errores de validación (400 fields) en cada campo del formulario', () => {
    const fixture = configurar(null);
    const host = fixture.nativeElement as HTMLElement;

    const setValor = (selector: string, valor: string) => {
      const input = host.querySelector(selector) as HTMLInputElement;
      input.value = valor;
      input.dispatchEvent(new Event('input'));
    };

    setValor('#huesped-nombre', 'Ana');
    setValor('#huesped-apellido', 'Barros');
    setValor('#huesped-documento', 'CC-111');
    setValor('#huesped-correo', 'ana@posada.demo');
    fixture.detectChanges();

    const form = host.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    httpTesting.expectOne(`${environment.apiUrl}/clients`).flush(
      {
        error: 'Datos inválidos',
        fields: {
          email: 'Correo electrónico inválido'
        }
      },
      { status: 400, statusText: 'Bad Request' }
    );
    fixture.detectChanges();

    const inputCorreo = host.querySelector('#huesped-correo') as HTMLInputElement;
    expect(inputCorreo.classList.contains('input--error')).toBeTrue();
    expect(inputCorreo.closest('ui-campo')?.textContent).toContain('Correo electrónico inválido');
  });

  it('pide confirmación para desactivar desde edición y vuelve al directorio', () => {
    const fixture = configurar('7');
    const router = TestBed.inject(Router);
    const confirmationService = TestBed.inject(ConfirmationService);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    httpTesting.expectOne(`${environment.apiUrl}/clients/7`).flush({
      id: 7,
      first_name: 'Carlos',
      last_name: 'Gómez',
      document: 'CC-777',
      phone: '+57 300 000 0000',
      email: 'carlos@posada.demo',
      nationality: 'Colombia',
      hotel_id: 1,
      status: 'ACTIVE'
    });
    fixture.detectChanges();

    const confirmSpy = spyOn(confirmationService, 'confirm').and.callFake((opts: Confirmation) => {
      opts.accept?.();
      return confirmationService;
    });

    const host = fixture.nativeElement as HTMLElement;
    const btnDesactivar = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Desactivar huésped')
    );
    expect(btnDesactivar).toBeDefined();
    btnDesactivar!.click();

    expect(confirmSpy).toHaveBeenCalled();

    const reqDelete = httpTesting.expectOne(`${environment.apiUrl}/clients/7`);
    expect(reqDelete.request.method).toBe('DELETE');
    reqDelete.flush(null, { status: 204, statusText: 'No Content' });

    expect(navigateSpy).toHaveBeenCalledWith(['/huespedes']);
  });
});
