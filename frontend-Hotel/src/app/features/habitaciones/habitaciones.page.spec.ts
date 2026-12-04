import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { formatDateOnly } from '../../core/utils/fecha';
import { UserI } from '../../models/auth';
import { ReservationResponseI } from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import { RoomTypeResponseI } from '../../models/RoomType';
import { AuthService } from '../../services/auth.service';
import { sumarDiasYmd } from './habitaciones.modelo';
import { HabitacionesPage } from './habitaciones.page';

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
    name: 'Doble',
    description: 'Habitación doble',
    max_people: 3,
    includes_breakfast: false,
    status: 'ACTIVE'
  }
];

const HABITACIONES_PRUEBA: RoomResponseI[] = [
  {
    id: 1,
    number: 101,
    floor: 1,
    capacity: 2,
    description: 'Sencilla primer piso',
    base_price: 180000,
    available: true,
    hotel_id: 1,
    roomtype_id: 1,
    status: 'ACTIVE',
    roomtype: TIPOS_PRUEBA[0]
  },
  {
    id: 2,
    number: 201,
    floor: 2,
    capacity: 3,
    description: 'Doble segundo piso',
    base_price: 240000,
    available: true,
    hotel_id: 1,
    roomtype_id: 2,
    status: 'ACTIVE',
    roomtype: TIPOS_PRUEBA[1]
  },
  {
    id: 3,
    number: 202,
    floor: 2,
    capacity: 3,
    description: 'Cambio de aire',
    base_price: 240000,
    available: false,
    hotel_id: 1,
    roomtype_id: 2,
    status: 'ACTIVE',
    roomtype: TIPOS_PRUEBA[1]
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

describe('HabitacionesPage', () => {
  let httpTesting: HttpTestingController;
  const hoy = formatDateOnly(new Date());
  const manana = sumarDiasYmd(hoy, 1);

  function configurar(roles: string[], responderConDatos = true) {
    TestBed.configureTestingModule({
      imports: [HabitacionesPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: crearAuthStub(roles) }
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HabitacionesPage);
    fixture.detectChanges();

    if (responderConDatos) {
      const esAdmin = roles.includes('admin');
      const reqRooms = httpTesting.expectOne(
        esAdmin ? `${environment.apiUrl}/rooms?hotel_id=1` : `${environment.apiUrl}/rooms`
      );
      const reqTypes = httpTesting.expectOne(`${environment.apiUrl}/room-types`);
      const reqRes = httpTesting.expectOne(
        esAdmin
          ? `${environment.apiUrl}/reservations?hotel_id=1&from=${hoy}&to=${manana}`
          : `${environment.apiUrl}/reservations?from=${hoy}&to=${manana}`
      );

      const reservas: ReservationResponseI[] = [
        {
          id: 50,
          reservation_date: hoy,
          start_date: hoy,
          end_date: manana,
          number_of_guests: 2,
          client_id: 7,
          room_id: 2,
          rate_id: null,
          hotel_id: 1,
          status: 'CONFIRMED',
          nights: 1,
          room_amount: 240000,
          services_amount: 0,
          total_amount: 240000,
          paid_amount: 0,
          balance: 240000,
          payment_status: 'UNPAID',
          client: {
            id: 7,
            first_name: 'Hans',
            last_name: 'Becker',
            document: '2002',
            phone: '3000000002',
            email: 'hans@posada.test',
            nationality: 'Alemania',
            hotel_id: 1,
            status: 'ACTIVE'
          }
        }
      ];

      reqRooms.flush(HABITACIONES_PRUEBA);
      reqTypes.flush(TIPOS_PRUEBA);
      reqRes.flush(reservas);
      fixture.detectChanges();
    }

    return fixture;
  }

  afterEach(() => {
    httpTesting.verify();
  });

  it('agrupa las habitaciones por piso en el tablero con ui-llavero y muestra acción de admin', () => {
    const fixture = configurar(['admin']);
    const host = fixture.nativeElement as HTMLElement;

    const pisos = Array.from(host.querySelectorAll('.piso-cabecera strong')).map((el) =>
      el.textContent?.trim()
    );
    expect(pisos.length).toBe(2);
    expect(pisos[0]).toContain('Piso 1');
    expect(pisos[1]).toContain('Piso 2');

    expect(host.querySelectorAll('ui-llavero').length).toBe(3);
    expect(host.querySelector('a[href="/habitaciones/nueva"]')).not.toBeNull();
  });

  it('oculta acciones de administración cuando el usuario es recepción', () => {
    const fixture = configurar(['recepcion']);
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('a[href="/habitaciones/nueva"]')).toBeNull();

    const btnTabla = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tabla')
    ) as HTMLButtonElement;
    btnTabla.click();
    fixture.detectChanges();

    expect(host.querySelector('table')).not.toBeNull();
    expect(host.textContent).not.toContain('Editar');
  });

  it('alterna entre tablero y tabla y filtra por estado y piso', () => {
    const fixture = configurar(['admin']);
    const host = fixture.nativeElement as HTMLElement;

    const btnTabla = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tabla')
    ) as HTMLButtonElement;
    btnTabla.click();
    fixture.detectChanges();

    expect(host.querySelectorAll('tbody tr').length).toBe(3);
    expect(host.textContent).toContain('Llega hoy');
    expect(host.textContent).toContain('Fuera de servicio');

    const pillFuera = Array.from(host.querySelectorAll('.filtro-pill')).find((p) =>
      p.textContent?.includes('Fuera de servicio')
    ) as HTMLButtonElement;
    pillFuera.click();
    fixture.detectChanges();

    const filas = host.querySelectorAll('tbody tr');
    expect(filas.length).toBe(1);
    expect(filas[0].textContent).toContain('202');
  });

  it('muestra el mensaje de error devuelto por el servidor si falla la carga', () => {
    const fixture = configurar(['recepcion'], false);
    const reqRooms = httpTesting.expectOne(`${environment.apiUrl}/rooms`);
    reqRooms.flush({ error: 'Error de acceso al catálogo' }, { status: 500, statusText: 'Error' });

    for (const req of httpTesting.match(`${environment.apiUrl}/room-types`)) {
      if (!req.cancelled) {
        req.flush(TIPOS_PRUEBA);
      }
    }
    for (const req of httpTesting.match(`${environment.apiUrl}/reservations?from=${hoy}&to=${manana}`)) {
      if (!req.cancelled) {
        req.flush([]);
      }
    }
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.estado-error')?.textContent).toContain('Error de acceso al catálogo');
  });

  it('filtra por tipo y piso, limpia filtros sin resultados y despliega el panel móvil', () => {
    const fixture = configurar(['admin']);
    const host = fixture.nativeElement as HTMLElement;

    const btnFiltrosMovil = host.querySelector('.filtros-toggle-btn') as HTMLButtonElement;
    expect(btnFiltrosMovil.getAttribute('aria-expanded')).toBe('false');
    btnFiltrosMovil.click();
    fixture.detectChanges();
    expect(btnFiltrosMovil.getAttribute('aria-expanded')).toBe('true');
    expect(host.querySelector('.filtros-contenido--abierto')).not.toBeNull();

    const selectTipo = host.querySelector('#filtro-tipo-habitacion') as HTMLSelectElement;
    selectTipo.value = '1';
    selectTipo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.querySelectorAll('ui-llavero').length).toBe(1);

    const selectPiso = host.querySelector('#filtro-piso-habitacion') as HTMLSelectElement;
    selectPiso.value = '2';
    selectPiso.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.querySelector('ui-vacio')?.textContent).toContain(
      'Ninguna habitación coincide con los filtros seleccionados.'
    );

    const btnLimpiar = host.querySelector('.vacio-accion') as HTMLButtonElement;
    btnLimpiar.click();
    fixture.detectChanges();
    expect(host.querySelectorAll('ui-llavero').length).toBe(3);
  });

  it('muestra estado vacío cuando el hotel no tiene habitaciones registradas', () => {
    const fixture = configurar(['admin'], false);
    httpTesting.expectOne(`${environment.apiUrl}/rooms?hotel_id=1`).flush([]);
    httpTesting.expectOne(`${environment.apiUrl}/room-types`).flush(TIPOS_PRUEBA);
    httpTesting
      .expectOne(`${environment.apiUrl}/reservations?hotel_id=1&from=${hoy}&to=${manana}`)
      .flush([]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('ui-vacio')?.textContent).toContain(
      'No hay habitaciones registradas en este hotel.'
    );
    expect(host.querySelector('.vacio-accion')?.textContent).toContain('Crear primera habitación');
  });
});
