import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { BehaviorSubject, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { formatDateOnly } from '../../core/utils/fecha';
import { UserI } from '../../models/auth';
import { ReservationResponseI } from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import { AuthService } from '../../services/auth.service';
import { HabitacionDetallePage } from './habitacion-detalle.page';
import { sumarDiasYmd } from './habitaciones.modelo';

const HABITACION_DETALLE: RoomResponseI = {
  id: 5,
  number: 205,
  floor: 2,
  capacity: 4,
  description: 'Familiar con balcón',
  base_price: 320000,
  available: true,
  hotel_id: 1,
  roomtype_id: 3,
  status: 'ACTIVE',
  roomtype: {
    id: 3,
    name: 'Familiar',
    description: 'Familiar amplia',
    max_people: 5,
    includes_breakfast: true,
    status: 'ACTIVE'
  }
};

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

describe('HabitacionDetallePage', () => {
  let httpTesting: HttpTestingController;
  const hoy = formatDateOnly(new Date());
  const manana = sumarDiasYmd(hoy, 1);
  const pasado = sumarDiasYmd(hoy, 3);

  function configurar(roles: string[]) {
    TestBed.configureTestingModule({
      imports: [HabitacionDetallePage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        ConfirmationService,
        MessageService,
        { provide: AuthService, useValue: crearAuthStub(roles) },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '5' })),
            snapshot: { paramMap: convertToParamMap({ id: '5' }) }
          }
        }
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HabitacionDetallePage);
    fixture.detectChanges();

    const esAdmin = roles.includes('admin');
    const reqRoom = httpTesting.expectOne(`${environment.apiUrl}/rooms/5`);
    const reqRes = httpTesting.expectOne(
      esAdmin
        ? `${environment.apiUrl}/reservations?hotel_id=1&room_id=5`
        : `${environment.apiUrl}/reservations?room_id=5`
    );

    const reservas: ReservationResponseI[] = [
      {
        id: 101,
        reservation_date: hoy,
        start_date: hoy,
        end_date: manana,
        number_of_guests: 4,
        client_id: 9,
        room_id: 5,
        rate_id: null,
        hotel_id: 1,
        status: 'CHECKED_IN',
        nights: 1,
        room_amount: 320000,
        services_amount: 0,
        total_amount: 320000,
        paid_amount: 320000,
        balance: 0,
        payment_status: 'PAID',
        client: {
          id: 9,
          first_name: 'Laura',
          last_name: 'Gómez',
          document: '3003',
          phone: '3000000003',
          email: 'laura@posada.test',
          nationality: 'Colombia',
          hotel_id: 1,
          status: 'ACTIVE'
        }
      },
      {
        id: 102,
        reservation_date: hoy,
        start_date: manana,
        end_date: pasado,
        number_of_guests: 3,
        client_id: 10,
        room_id: 5,
        rate_id: null,
        hotel_id: 1,
        status: 'CONFIRMED',
        nights: 2,
        room_amount: 640000,
        services_amount: 0,
        total_amount: 640000,
        paid_amount: 200000,
        balance: 440000,
        payment_status: 'PARTIAL',
        client: {
          id: 10,
          first_name: 'Ricardo',
          last_name: 'Solano',
          document: '3004',
          phone: '3000000004',
          email: 'ricardo@posada.test',
          nationality: 'Colombia',
          hotel_id: 1,
          status: 'ACTIVE'
        }
      }
    ];

    reqRoom.flush(HABITACION_DETALLE);
    reqRes.flush(reservas);
    fixture.detectChanges();

    return fixture;
  }

  afterEach(() => {
    httpTesting.verify();
  });

  it('muestra reserva actual, próximas reservas con enlaces y oculta acciones de admin para recepción', () => {
    const fixture = configurar(['recepcion']);
    const host = fixture.nativeElement as HTMLElement;

    expect(host.textContent).toContain('Habitación 205');
    expect(host.textContent).toContain('Laura Gómez');
    expect(host.textContent).toContain('Ricardo Solano');
    expect(host.querySelector('a[href="/reservas/101"]')).not.toBeNull();
    expect(host.querySelector('a[href="/reservas/102"]')).not.toBeNull();
    expect(host.querySelector('a[href="/reservas/nueva?habitacion=5"]')).not.toBeNull();

    expect(host.textContent).not.toContain('Marcar fuera de servicio');
    expect(host.textContent).not.toContain('Desactivar');
    expect(host.querySelector('a[href="/habitaciones/5/editar"]')).toBeNull();
  });

  it('permite al admin cambiar disponibilidad con confirmación y recarga los datos', () => {
    const fixture = configurar(['admin']);
    const confirmationService = TestBed.inject(ConfirmationService);
    const messageService = TestBed.inject(MessageService);

    spyOn(confirmationService, 'confirm').and.callFake((config: Confirmation) => {
      config.accept?.();
      return confirmationService;
    });
    const toastSpy = spyOn(messageService, 'add');

    const host = fixture.nativeElement as HTMLElement;
    const btnDisponibilidad = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Marcar fuera de servicio')
    ) as HTMLButtonElement;
    btnDisponibilidad.click();

    const reqPatch = httpTesting.expectOne(`${environment.apiUrl}/rooms/5`);
    expect(reqPatch.request.method).toBe('PATCH');
    expect(reqPatch.request.body).toEqual({ available: false });
    reqPatch.flush({ ...HABITACION_DETALLE, available: false });

    // RoomService.update dispara refresh() internamente
    httpTesting.expectOne(`${environment.apiUrl}/rooms?hotel_id=1`).flush([
      { ...HABITACION_DETALLE, available: false }
    ]);

    // La vista recarga habitación y sus reservas desde la API
    httpTesting
      .expectOne(`${environment.apiUrl}/rooms/5`)
      .flush({ ...HABITACION_DETALLE, available: false });
    httpTesting
      .expectOne(`${environment.apiUrl}/reservations?hotel_id=1&room_id=5`)
      .flush([]);
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalled();
    expect(host.textContent).toContain('Marcar disponible');
  });

  it('permite al admin desactivar la habitación con confirmación y regresa al tablero', () => {
    const fixture = configurar(['admin']);
    const confirmationService = TestBed.inject(ConfirmationService);
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    spyOn(confirmationService, 'confirm').and.callFake((config: Confirmation) => {
      config.accept?.();
      return confirmationService;
    });

    const host = fixture.nativeElement as HTMLElement;
    const btnDesactivar = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Desactivar')
    ) as HTMLButtonElement;
    btnDesactivar.click();

    const reqDelete = httpTesting.expectOne(`${environment.apiUrl}/rooms/5`);
    expect(reqDelete.request.method).toBe('DELETE');
    reqDelete.flush(null, { status: 204, statusText: 'No Content' });

    // RoomService.delete dispara refresh() internamente
    httpTesting.expectOne(`${environment.apiUrl}/rooms?hotel_id=1`).flush([]);

    expect(navigateSpy).toHaveBeenCalledWith(['/habitaciones']);
  });

  it('muestra el mensaje de error del servidor cuando falla la carga del detalle', () => {
    TestBed.configureTestingModule({
      imports: [HabitacionDetallePage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        ConfirmationService,
        MessageService,
        { provide: AuthService, useValue: crearAuthStub(['recepcion']) },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ id: '999' })),
            snapshot: { paramMap: convertToParamMap({ id: '999' }) }
          }
        }
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HabitacionDetallePage);
    fixture.detectChanges();

    httpTesting
      .expectOne(`${environment.apiUrl}/rooms/999`)
      .flush({ error: 'Habitación no encontrada' }, { status: 404, statusText: 'Not Found' });
    for (const req of httpTesting.match(`${environment.apiUrl}/reservations?room_id=999`)) {
      if (!req.cancelled) {
        req.flush([]);
      }
    }
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.estado-error')?.textContent).toContain('Habitación no encontrada');
  });
});
