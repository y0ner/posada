import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { environment } from '../../../environments/environment';
import { ReservationResponseI } from '../../models/Reservation';
import { PosadaPreset } from '../../tema/posada.preset';
import { PaymentDetalleApi } from './facturacion.api';
import {
  calcularRangoPeriodo,
  calcularSaldoPorCobrar,
  calcularTotalesPorMetodo,
  filtrarPagos,
  filtrarReservasConSaldo,
  obtenerCuentasPorCobrar
} from './facturacion.helpers';
import { FacturacionPage } from './facturacion.page';

function crearReserva(
  parcial: Partial<ReservationResponseI> & { id: number }
): ReservationResponseI {
  return {
    reservation_date: '2026-12-01T15:00:00.000Z',
    start_date: '2026-12-02',
    end_date: '2026-12-06',
    number_of_guests: 2,
    client_id: parcial.client_id ?? 10,
    room_id: parcial.room_id ?? 20,
    rate_id: null,
    hotel_id: 1,
    status: parcial.status ?? 'CHECKED_IN',
    notes: null,
    nights: 4,
    room_amount: 400000,
    services_amount: 80000,
    total_amount: 480000,
    paid_amount: 294000,
    balance: 186000,
    payment_status: 'PARTIAL',
    client: {
      id: parcial.client_id ?? 10,
      first_name: 'Kevin Andrés',
      last_name: 'Iguarán',
      document: '11223344',
      phone: '3001112233',
      email: 'kevin@ejemplo.test',
      nationality: 'Colombia',
      hotel_id: 1,
      status: 'ACTIVE'
    },
    room: {
      id: parcial.room_id ?? 20,
      number: '304',
      floor: '3',
      capacity: 2,
      description: 'Doble',
      base_price: 100000,
      available: true,
      hotel_id: 1,
      roomtype_id: 2,
      status: 'ACTIVE'
    },
    ...parcial
  };
}

function crearPago(parcial: Partial<PaymentDetalleApi> & { id: number }): PaymentDetalleApi {
  return {
    reservation_id: parcial.reservation_id ?? 2016,
    amount: parcial.amount ?? 200000,
    method: parcial.method ?? 'CASH',
    currency: 'COP',
    payment_date: parcial.payment_date ?? '2026-12-04T14:00:00.000Z',
    reference: parcial.reference ?? 'REC-001',
    status: parcial.status ?? 'ACTIVE',
    ...parcial
  };
}

describe('facturacion.helpers', () => {
  it('calcula totales por método excluyendo los pagos anulados', () => {
    const pagos: PaymentDetalleApi[] = [
      crearPago({ id: 1, method: 'CASH', amount: 150000, status: 'ACTIVE' }),
      crearPago({ id: 2, method: 'CARD', amount: 300000, status: 'ACTIVE' }),
      crearPago({ id: 3, method: 'TRANSFER', amount: 450000, status: 'ACTIVE' }),
      crearPago({ id: 4, method: 'CASH', amount: 999000, status: 'CANCELLED' }),
      crearPago({ id: 5, method: 'TRANSFER', amount: 500000, status: 'CANCELLED' })
    ];

    const totales = calcularTotalesPorMetodo(pagos);

    expect(totales.CASH).toBe(150000);
    expect(totales.CARD).toBe(300000);
    expect(totales.TRANSFER).toBe(450000);
    expect(totales.total).toBe(900000);
    expect(totales.conteos).toEqual({
      CASH: 1,
      CARD: 1,
      TRANSFER: 1,
      total: 3
    });
  });

  it('filtra cuentas por cobrar en PENDING, CONFIRMED y CHECKED_IN con saldo > 0, ordenadas por salida', () => {
    const reservas: ReservationResponseI[] = [
      crearReserva({ id: 1, status: 'CHECKED_IN', balance: 0, payment_status: 'PAID', end_date: '2026-12-04' }),
      crearReserva({ id: 2, status: 'CONFIRMED', balance: 540000, end_date: '2026-12-08' }),
      crearReserva({ id: 3, status: 'CANCELLED', balance: 300000, end_date: '2026-12-03' }),
      crearReserva({ id: 4, status: 'CHECKED_IN', balance: 186000, end_date: '2026-12-05' }),
      crearReserva({ id: 5, status: 'PENDING', balance: 250000, end_date: '2026-12-06' }),
      crearReserva({ id: 6, status: 'CHECKED_OUT', balance: 120000, end_date: '2026-12-02' })
    ];

    const cuentas = obtenerCuentasPorCobrar(reservas);
    expect(cuentas.map((r) => r.id)).toEqual([4, 5, 2]);
    expect(calcularSaldoPorCobrar(reservas)).toBe(976000);
  });

  it('filtra reservas con saldo por número de reserva, habitación o nombre del huésped', () => {
    const reservas: ReservationResponseI[] = [
      crearReserva({
        id: 2016,
        balance: 186000,
        room: {
          id: 1,
          number: '304',
          floor: '3',
          capacity: 2,
          description: '',
          base_price: 100000,
          available: true,
          hotel_id: 1,
          roomtype_id: 2,
          status: 'ACTIVE'
        }
      }),
      crearReserva({
        id: 2041,
        balance: 1080000,
        client: {
          id: 11,
          first_name: 'Ana Lucía',
          last_name: 'Barros',
          document: '99887766',
          phone: '3000000001',
          email: 'ana@ejemplo.test',
          nationality: 'Colombia',
          hotel_id: 1,
          status: 'ACTIVE'
        },
        room: {
          id: 2,
          number: '205',
          floor: '2',
          capacity: 4,
          description: '',
          base_price: 180000,
          available: true,
          hotel_id: 1,
          roomtype_id: 3,
          status: 'ACTIVE'
        }
      })
    ];

    expect(filtrarReservasConSaldo(reservas, 'iguaran').map((r) => r.id)).toEqual([2016]);
    expect(filtrarReservasConSaldo(reservas, '2041').map((r) => r.id)).toEqual([2041]);
    expect(filtrarReservasConSaldo(reservas, '205').map((r) => r.id)).toEqual([2041]);
    expect(filtrarReservasConSaldo(reservas, '#R-2016').map((r) => r.id)).toEqual([2016]);
  });

  it('filtra pagos por método y estado, y calcula rangos mensuales', () => {
    const pagos: PaymentDetalleApi[] = [
      crearPago({ id: 1, method: 'CASH', status: 'ACTIVE' }),
      crearPago({ id: 2, method: 'CARD', status: 'CANCELLED' }),
      crearPago({ id: 3, method: 'CARD', status: 'ACTIVE' })
    ];

    expect(filtrarPagos(pagos, 'CARD', 'ACTIVE').map((p) => p.id)).toEqual([3]);
    expect(filtrarPagos(pagos, 'ALL', 'CANCELLED').map((p) => p.id)).toEqual([2]);

    const actual = calcularRangoPeriodo('este_mes', new Date(2026, 11, 4));
    expect(actual).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
      etiqueta: 'Diciembre 2026'
    });

    const anterior = calcularRangoPeriodo('mes_anterior', new Date(2026, 0, 15));
    expect(anterior).toEqual({
      from: '2025-12-01',
      to: '2025-12-31',
      etiqueta: 'Diciembre 2025'
    });
  });
});

describe('FacturacionPage', () => {
  let httpTesting: HttpTestingController;
  let confirmationService: ConfirmationService;
  let messageService: MessageService;

  const rangoEsteMes = calcularRangoPeriodo('este_mes');
  const texto = (el: Element | null): string =>
    (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

  function configurar() {
    TestBed.configureTestingModule({
      imports: [FacturacionPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideAnimationsAsync(),
        providePrimeNG({ theme: { preset: PosadaPreset, options: { darkModeSelector: false } } }),
        ConfirmationService,
        MessageService
      ]
    });

    httpTesting = TestBed.inject(HttpTestingController);
    confirmationService = TestBed.inject(ConfirmationService);
    messageService = TestBed.inject(MessageService);

    const fixture = TestBed.createComponent(FacturacionPage);
    fixture.detectChanges();
    return fixture;
  }

  function responderCargaInicial(
    pagos: PaymentDetalleApi[],
    reservas: ReservationResponseI[]
  ): void {
    const reqPagos = httpTesting.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/payments` &&
        req.params.get('from') === rangoEsteMes.from &&
        req.params.get('to') === rangoEsteMes.to
    );
    expect(reqPagos.request.method).toBe('GET');
    reqPagos.flush(pagos);

    const reqReservas = httpTesting.expectOne(
      (req) => req.url === `${environment.apiUrl}/reservations` && !req.params.has('status')
    );
    expect(reqReservas.request.method).toBe('GET');
    reqReservas.flush(reservas);
  }

  afterEach(() => {
    httpTesting.verify();
  });

  it('muestra resumen excluyendo anulados, tabla de pagos y cuentas por cobrar ordenadas', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.esqueleto-tabla')).not.toBeNull();

    const reservas: ReservationResponseI[] = [
      crearReserva({
        id: 2041,
        status: 'CONFIRMED',
        end_date: '2026-12-08',
        balance: 1080000,
        client: {
          id: 11,
          first_name: 'Ana Lucía',
          last_name: 'Barros',
          document: '99887766',
          phone: '3000000001',
          email: 'ana@ejemplo.test',
          nationality: 'Colombia',
          hotel_id: 1,
          status: 'ACTIVE'
        }
      }),
      crearReserva({
        id: 2016,
        status: 'CHECKED_IN',
        end_date: '2026-12-04',
        balance: 186000
      }),
      crearReserva({
        id: 2045,
        status: 'PENDING',
        end_date: '2026-12-06',
        balance: 350000
      }),
      crearReserva({
        id: 2035,
        status: 'CHECKED_OUT',
        end_date: '2026-12-03',
        balance: 0,
        payment_status: 'PAID'
      })
    ];

    const pagos: PaymentDetalleApi[] = [
      crearPago({ id: 1, reservation_id: 2016, method: 'CASH', amount: 294000, status: 'ACTIVE' }),
      crearPago({ id: 2, reservation_id: 2041, method: 'TRANSFER', amount: 900000, status: 'ACTIVE' }),
      crearPago({ id: 3, reservation_id: 2035, method: 'CARD', amount: 500000, status: 'CANCELLED' })
    ];

    responderCargaInicial(pagos, reservas);
    fixture.detectChanges();

    const metodosTexto = texto(host.querySelector('.metodos-barra'));
    expect(metodosTexto).toContain('$ 900.000');
    expect(metodosTexto).toContain('$ 294.000');
    expect(metodosTexto).toContain('$ 1.194.000');
    expect(metodosTexto).not.toContain('$ 1.694.000');

    const resumenLinea = texto(host.querySelector('.resumen-linea'));
    expect(resumenLinea).toContain('$ 1.194.000');
    expect(resumenLinea).toContain('$ 1.616.000');
    expect(resumenLinea).toContain('por cobrar');

    const totalLista = texto(host.querySelector('.cuentas-resumen-total'));
    expect(totalLista).toContain('$ 1.616.000');

    const enlacesCobrar = Array.from(
      host.querySelectorAll('a')
    ).filter((a) => a.textContent?.includes('Cobrar'));
    expect(enlacesCobrar.length).toBe(3);
    expect(enlacesCobrar[0].getAttribute('href')).toContain('/reservas/2016?accion=cobrar');
    expect(enlacesCobrar[1].getAttribute('href')).toContain('/reservas/2045?accion=cobrar');
    expect(enlacesCobrar[2].getAttribute('href')).toContain('/reservas/2041?accion=cobrar');
    expect(host.querySelector('.cuentas-pie')).toBeNull();
  });

  it('muestra las primeras 10 cuentas por cobrar por fecha de salida y alterna Ver todas / Ver menos', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const estados: Array<'PENDING' | 'CONFIRMED' | 'CHECKED_IN'> = [
      'PENDING',
      'CONFIRMED',
      'CHECKED_IN'
    ];
    const reservas: ReservationResponseI[] = Array.from({ length: 15 }, (_, idx) => {
      const orden = 15 - idx;
      const dia = String(orden).padStart(2, '0');
      return crearReserva({
        id: 3000 + orden,
        status: estados[idx % estados.length],
        end_date: `2026-12-${dia}`,
        balance: 100000
      });
    });

    responderCargaInicial([], reservas);
    fixture.detectChanges();

    const enlacesIniciales = Array.from(
      host.querySelectorAll('a')
    ).filter((a) => a.textContent?.includes('Cobrar'));
    expect(enlacesIniciales.length).toBe(10);
    expect(enlacesIniciales[0].getAttribute('href')).toContain('/reservas/3001?accion=cobrar');
    expect(enlacesIniciales[9].getAttribute('href')).toContain('/reservas/3010?accion=cobrar');

    const pie = host.querySelector('.cuentas-pie');
    expect(pie?.textContent).toContain('Mostrando 10 de 15');
    const botonToggle = pie?.querySelector('button') as HTMLButtonElement;
    expect(botonToggle.textContent).toContain('Ver todas (15)');
    expect(botonToggle.getAttribute('aria-expanded')).toBe('false');

    botonToggle.click();
    fixture.detectChanges();

    const enlacesExpandido = Array.from(
      host.querySelectorAll('a')
    ).filter((a) => a.textContent?.includes('Cobrar'));
    expect(enlacesExpandido.length).toBe(15);
    expect(enlacesExpandido[14].getAttribute('href')).toContain('/reservas/3015?accion=cobrar');
    expect(pie?.textContent).toContain('Mostrando 15 de 15');
    expect(botonToggle.textContent).toContain('Ver menos');
    expect(botonToggle.getAttribute('aria-expanded')).toBe('true');

    botonToggle.click();
    fixture.detectChanges();

    const enlacesContraido = Array.from(
      host.querySelectorAll('a')
    ).filter((a) => a.textContent?.includes('Cobrar'));
    expect(enlacesContraido.length).toBe(10);
    expect(botonToggle.textContent).toContain('Ver todas (15)');
  });

  it('muestra error 409 del servidor en el campo monto al superar el saldo y registra pago válido', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;
    const toastSpy = spyOn(messageService, 'add');

    const reservas: ReservationResponseI[] = [
      crearReserva({
        id: 2016,
        status: 'CHECKED_IN',
        balance: 186000,
        paid_amount: 294000,
        total_amount: 480000
      })
    ];
    responderCargaInicial([], reservas);
    fixture.detectChanges();

    const botonAbrir = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Registrar pago')
    ) as HTMLButtonElement;
    botonAbrir.click();
    fixture.detectChanges();

    const inputMonto = host.querySelector('#pago-monto') as HTMLInputElement;
    expect(inputMonto.value).toBe('186000');

    inputMonto.value = '250000';
    inputMonto.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = host.querySelector('p-dialog form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const reqError = httpTesting.expectOne(`${environment.apiUrl}/payments`);
    expect(reqError.request.method).toBe('POST');
    expect(reqError.request.body).toEqual({
      reservation_id: 2016,
      amount: 250000,
      method: 'TRANSFER'
    });
    reqError.flush(
      { error: 'El monto (250000) supera el saldo pendiente (186000)' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    const campoMonto = inputMonto.closest('ui-campo');
    expect(campoMonto?.textContent).toContain('El monto (250000) supera el saldo pendiente (186000)');
    expect(inputMonto.classList).toContain('input--error');
    expect(inputMonto.getAttribute('aria-invalid')).toBe('true');

    inputMonto.value = '186000';
    inputMonto.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(campoMonto?.querySelector('.mensaje-error')).toBeNull();

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const reqOk = httpTesting.expectOne(`${environment.apiUrl}/payments`);
    reqOk.flush(crearPago({ id: 50, reservation_id: 2016, amount: 186000, method: 'TRANSFER' }));

    responderCargaInicial(
      [crearPago({ id: 50, reservation_id: 2016, amount: 186000, method: 'TRANSFER' })],
      [crearReserva({ id: 2016, status: 'CHECKED_IN', balance: 0, payment_status: 'PAID' })]
    );
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({
        severity: 'success',
        summary: 'Pago registrado'
      })
    );
  });

  it('anula un pago con confirmación y recarga los datos', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;
    const toastSpy = spyOn(messageService, 'add');
    const confirmSpy = spyOn(confirmationService, 'confirm').and.callFake(
      (confirmacion: Confirmation) => {
        confirmacion.accept?.();
        return confirmationService;
      }
    );

    const reserva = crearReserva({ id: 2016, status: 'CHECKED_IN', balance: 0, payment_status: 'PAID' });
    const pago = crearPago({ id: 9, reservation_id: 2016, amount: 480000, method: 'CASH', status: 'ACTIVE' });
    responderCargaInicial([pago], [reserva]);
    fixture.detectChanges();

    const botonAnular = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Anular'
    ) as HTMLButtonElement;
    botonAnular.click();
    fixture.detectChanges();

    expect(confirmSpy).toHaveBeenCalled();

    const reqVoid = httpTesting.expectOne(`${environment.apiUrl}/payments/9/void`);
    expect(reqVoid.request.method).toBe('POST');
    reqVoid.flush({ ...pago, status: 'CANCELLED' });

    responderCargaInicial(
      [{ ...pago, status: 'CANCELLED' }],
      [crearReserva({ id: 2016, status: 'CHECKED_IN', balance: 480000, payment_status: 'UNPAID' })]
    );
    fixture.detectChanges();

    expect(toastSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({
        severity: 'success',
        summary: 'Pago anulado'
      })
    );
    expect(host.textContent).toContain('Anulado');
  });

  it('filtra por método y estado, y recarga al cambiar periodo a mes anterior', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const reservas = [crearReserva({ id: 2016, balance: 0, payment_status: 'PAID' })];
    const pagos = [
      crearPago({ id: 1, reservation_id: 2016, method: 'CASH', amount: 100000, status: 'ACTIVE' }),
      crearPago({ id: 2, reservation_id: 2016, method: 'CARD', amount: 200000, status: 'ACTIVE' }),
      crearPago({ id: 3, reservation_id: 2016, method: 'CARD', amount: 300000, status: 'CANCELLED' })
    ];
    responderCargaInicial(pagos, reservas);
    fixture.detectChanges();

    const botonEfectivo = Array.from(host.querySelectorAll('.filtro-pill')).find((b) =>
      b.textContent?.trim() === 'Efectivo'
    ) as HTMLButtonElement;
    botonEfectivo.click();
    fixture.detectChanges();

    const pie = texto(host.querySelector('.tabla-pie-totales'));
    expect(pie).toContain('$ 100.000');

    const selectPeriodo = host.querySelector('#periodo-facturacion') as HTMLSelectElement;
    selectPeriodo.value = 'mes_anterior';
    selectPeriodo.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const rangoAnterior = calcularRangoPeriodo('mes_anterior');
    const reqAnterior = httpTesting.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/payments` &&
        req.params.get('from') === rangoAnterior.from &&
        req.params.get('to') === rangoAnterior.to
    );
    reqAnterior.flush([]);
    const reqRes = httpTesting.expectOne(
      (req) => req.url === `${environment.apiUrl}/reservations` && !req.params.has('status')
    );
    reqRes.flush(reservas);
    fixture.detectChanges();

    expect(host.textContent).toContain('No hay pagos registrados');
  });

  it('muestra estado vacío cuando no hay pagos ni cuentas por cobrar', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    responderCargaInicial([], []);
    fixture.detectChanges();

    expect(host.textContent).toContain('No hay pagos registrados para los filtros seleccionados.');
    expect(host.textContent).toContain('No hay reservas con saldo pendiente por cobrar.');
  });

  it('muestra estado de error y permite reintentar la carga', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const reqPagos = httpTesting.expectOne(
      (req) => req.url === `${environment.apiUrl}/payments`
    );
    reqPagos.flush(
      { error: 'Error interno al consultar pagos' },
      { status: 500, statusText: 'Internal Server Error' }
    );
    const reqReservas = httpTesting.expectOne(
      (req) => req.url === `${environment.apiUrl}/reservations` && !req.params.has('status')
    );
    if (!reqReservas.cancelled) {
      reqReservas.flush([]);
    }
    fixture.detectChanges();

    expect(host.textContent).toContain('Error interno al consultar pagos');

    const botonReintentar = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reintentar')
    ) as HTMLButtonElement;
    botonReintentar.click();
    fixture.detectChanges();

    responderCargaInicial(
      [crearPago({ id: 7, reservation_id: 2016, amount: 150000, method: 'CASH' })],
      [crearReserva({ id: 2016, balance: 0, payment_status: 'PAID' })]
    );
    fixture.detectChanges();

    expect(texto(host)).toContain('$ 150.000');
  });

  it('valida el rango personalizado y consulta pagos con las fechas seleccionadas', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    responderCargaInicial([], []);
    fixture.detectChanges();

    const selectPeriodo = host.querySelector('#periodo-facturacion') as HTMLSelectElement;
    selectPeriodo.value = 'rango';
    selectPeriodo.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const inputDesde = host.querySelector('#filtro-desde') as HTMLInputElement;
    const inputHasta = host.querySelector('#filtro-hasta') as HTMLInputElement;

    inputDesde.value = '2026-12-10';
    inputDesde.dispatchEvent(new Event('input'));
    inputHasta.value = '2026-12-05';
    inputHasta.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const botonAplicar = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Aplicar rango')
    ) as HTMLButtonElement;
    botonAplicar.click();
    fixture.detectChanges();

    expect(host.textContent).toContain('La fecha final debe ser igual o posterior a la inicial.');

    inputDesde.value = '2026-12-01';
    inputDesde.dispatchEvent(new Event('input'));
    inputHasta.value = '2026-12-04';
    inputHasta.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    botonAplicar.click();
    fixture.detectChanges();

    const reqRango = httpTesting.expectOne(
      (req) =>
        req.url === `${environment.apiUrl}/payments` &&
        req.params.get('from') === '2026-12-01' &&
        req.params.get('to') === '2026-12-04'
    );
    reqRango.flush([]);
    const reqRes = httpTesting.expectOne(
      (req) => req.url === `${environment.apiUrl}/reservations` && !req.params.has('status')
    );
    reqRes.flush([]);
    fixture.detectChanges();

    expect(host.textContent).toContain('01 dic 2026 a 04 dic 2026');
  });

  it('filtra reservas con saldo en el diálogo y actualiza el monto prellenado', () => {
    const fixture = configurar();
    const host = fixture.nativeElement as HTMLElement;

    const reservas: ReservationResponseI[] = [
      crearReserva({ id: 2016, end_date: '2026-12-04', balance: 186000 }),
      crearReserva({
        id: 2041,
        end_date: '2026-12-08',
        balance: 1080000,
        client: {
          id: 11,
          first_name: 'Ana Lucía',
          last_name: 'Barros',
          document: '99887766',
          phone: '3000000001',
          email: 'ana@ejemplo.test',
          nationality: 'Colombia',
          hotel_id: 1,
          status: 'ACTIVE'
        }
      })
    ];
    responderCargaInicial([], reservas);
    fixture.detectChanges();

    const botonAbrir = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Registrar pago')
    ) as HTMLButtonElement;
    botonAbrir.click();
    fixture.detectChanges();

    const inputMonto = host.querySelector('#pago-monto') as HTMLInputElement;
    expect(inputMonto.value).toBe('186000');

    const inputBuscar = host.querySelector('#buscar-reserva-pago') as HTMLInputElement;
    inputBuscar.value = 'Barros';
    inputBuscar.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(inputMonto.value).toBe('1080000');
  });
});
