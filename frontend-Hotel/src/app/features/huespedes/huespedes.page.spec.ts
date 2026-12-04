import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { environment } from '../../../environments/environment';
import { ClientResponseI } from '../../models/Client';
import { ReservationResponseI } from '../../models/Reservation';
import { AuthService } from '../../services/auth.service';
import { HuespedesPage } from './huespedes.page';

const CLIENTES_PRUEBA: ClientResponseI[] = [
  {
    id: 1,
    first_name: 'Ana Lucía',
    last_name: 'Barros',
    document: 'CC-1045612890',
    phone: '+57 315 555 0101',
    email: 'ana.barros@posada.demo',
    nationality: 'Colombia',
    hotel_id: 1,
    status: 'ACTIVE'
  },
  {
    id: 2,
    first_name: 'Hans',
    last_name: 'Becker',
    document: 'PAS-DE8891',
    phone: '+49 170 555 0133',
    email: 'hans.becker@posada.demo',
    nationality: 'Alemania',
    hotel_id: 1,
    status: 'ACTIVE'
  }
];

const RESERVAS_PRUEBA: ReservationResponseI[] = [
  {
    id: 101,
    reservation_date: '2026-12-01T12:00:00.000Z',
    start_date: '2026-12-02',
    end_date: '2026-12-06',
    number_of_guests: 1,
    client_id: 1,
    room_id: 5,
    rate_id: null,
    hotel_id: 1,
    status: 'CHECKED_IN',
    nights: 4,
    room_amount: 600000,
    services_amount: 0,
    total_amount: 600000,
    paid_amount: 300000,
    balance: 300000,
    payment_status: 'PARTIAL',
    room: {
      id: 5,
      number: 205,
      floor: 2,
      capacity: 2,
      description: 'Habitación doble',
      base_price: 150000,
      available: true,
      roomtype_id: 1,
      hotel_id: 1,
      status: 'ACTIVE'
    }
  }
];

describe('HuespedesPage', () => {
  let httpTesting: HttpTestingController;

  function configurar() {
    TestBed.configureTestingModule({
      imports: [HuespedesPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        MessageService,
        ConfirmationService
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HuespedesPage);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    httpTesting.verify();
    TestBed.inject(AuthService).clearSession();
  });

  it('carga el directorio de huéspedes y muestra su estado actual', () => {
    const fixture = configurar();

    httpTesting.expectOne(`${environment.apiUrl}/clients`).flush(CLIENTES_PRUEBA);
    httpTesting.expectOne(`${environment.apiUrl}/reservations`).flush(RESERVAS_PRUEBA);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Ana Lucía Barros');
    expect(host.textContent).toContain('En casa');
    expect(host.textContent).toContain('Hab. 205');
    expect(host.textContent).toContain('Hans Becker');
    expect(host.textContent).toContain('Sin reserva');
  });

  it('ejecuta la búsqueda con espera de 250 ms usando fakeAsync', fakeAsync(() => {
    const fixture = configurar();

    httpTesting.expectOne(`${environment.apiUrl}/clients`).flush(CLIENTES_PRUEBA);
    httpTesting.expectOne(`${environment.apiUrl}/reservations`).flush(RESERVAS_PRUEBA);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector('#buscar-huesped') as HTMLInputElement;
    input.value = 'Barros';
    input.dispatchEvent(new Event('input'));

    tick(200);
    expect(httpTesting.match((r) => r.url === `${environment.apiUrl}/clients`).length).toBe(0);

    tick(50);
    const reqBusqueda = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/clients` && r.params.get('q') === 'Barros'
    );
    expect(reqBusqueda.request.method).toBe('GET');
    reqBusqueda.flush([CLIENTES_PRUEBA[0]]);
    tick();
    fixture.detectChanges();

    expect(host.textContent).toContain('Ana Lucía Barros');
    expect(host.textContent).not.toContain('Hans Becker');
  }));

  it('filtra por nacionalidad localmente sin volver a consultar la API', () => {
    const fixture = configurar();

    httpTesting.expectOne(`${environment.apiUrl}/clients`).flush(CLIENTES_PRUEBA);
    httpTesting.expectOne(`${environment.apiUrl}/reservations`).flush(RESERVAS_PRUEBA);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const select = host.querySelector('#filtro-nacionalidad') as HTMLSelectElement;
    select.value = 'Alemania';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(host.textContent).toContain('Hans Becker');
    expect(host.textContent).not.toContain('Ana Lucía Barros');
  });

  it('muestra el mensaje de error del servidor si falla la carga', () => {
    const fixture = configurar();

    httpTesting
      .expectOne(`${environment.apiUrl}/clients`)
      .flush({ error: 'Servicio temporalmente no disponible' }, { status: 500, statusText: 'Error' });
    for (const req of httpTesting.match(`${environment.apiUrl}/reservations`)) {
      if (!req.cancelled) {
        req.flush([]);
      }
    }
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Servicio temporalmente no disponible');
    expect(host.textContent).toContain('Reintentar');
  });

  it('permite limpiar filtros y volver a buscar el mismo término', fakeAsync(() => {
    const fixture = configurar();

    httpTesting.expectOne(`${environment.apiUrl}/clients`).flush(CLIENTES_PRUEBA);
    httpTesting.expectOne(`${environment.apiUrl}/reservations`).flush(RESERVAS_PRUEBA);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector('#buscar-huesped') as HTMLInputElement;
    input.value = 'Inexistente';
    input.dispatchEvent(new Event('input'));
    tick(250);

    httpTesting
      .expectOne((r) => r.url === `${environment.apiUrl}/clients` && r.params.get('q') === 'Inexistente')
      .flush([]);
    tick();
    fixture.detectChanges();

    expect(host.textContent).toContain('No hay huéspedes que coincidan con la búsqueda o el filtro.');
    const btnLimpiar = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Limpiar filtros')
    );
    expect(btnLimpiar).toBeDefined();
    btnLimpiar!.click();

    const reqRestaurar = httpTesting.expectOne(
      (r) => r.url === `${environment.apiUrl}/clients` && !r.params.has('q')
    );
    reqRestaurar.flush(CLIENTES_PRUEBA);
    tick();
    fixture.detectChanges();
    expect(host.textContent).toContain('Ana Lucía Barros');

    input.value = 'Inexistente';
    input.dispatchEvent(new Event('input'));
    tick(250);
    httpTesting
      .expectOne((r) => r.url === `${environment.apiUrl}/clients` && r.params.get('q') === 'Inexistente')
      .flush([]);
    tick();
  }));

  it('pagina el directorio de 12 en 12 huéspedes', () => {
    const muchosClientes: ClientResponseI[] = Array.from({ length: 14 }, (_, indice) => ({
      id: indice + 1,
      first_name: `Huésped ${indice + 1}`,
      last_name: 'Prueba',
      document: `CC-${1000 + indice}`,
      phone: '3000000000',
      email: `huesped${indice + 1}@posada.demo`,
      nationality: 'Colombia',
      hotel_id: 1,
      status: 'ACTIVE'
    }));

    const fixture = configurar();
    httpTesting.expectOne(`${environment.apiUrl}/clients`).flush(muchosClientes);
    httpTesting.expectOne(`${environment.apiUrl}/reservations`).flush([]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Mostrando 1–12 de 14 huéspedes');
    expect(host.textContent).not.toContain('Huésped 13 Prueba');

    const btnSiguiente = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Siguiente')
    );
    expect(btnSiguiente).toBeDefined();
    btnSiguiente!.click();
    fixture.detectChanges();

    expect(host.textContent).toContain('Mostrando 13–14 de 14 huéspedes');
    expect(host.textContent).toContain('Huésped 13 Prueba');
  });
});
