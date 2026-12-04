import { ClientResponseI } from '../../models/Client';
import { ReservationResponseI } from '../../models/Reservation';
import {
  calcularResumenFinancieroHuesped,
  derivarEstadoHuesped,
  extraerNacionalidades,
  filtrarClientesPorNacionalidad,
  nombreCompletoHuesped
} from './huespedes.modelo';

function crearReservaBase(
  parcial: Partial<ReservationResponseI> & { id: number; status: ReservationResponseI['status'] }
): ReservationResponseI {
  return {
    reservation_date: '2026-12-01T10:00:00.000Z',
    start_date: '2026-12-02',
    end_date: '2026-12-05',
    number_of_guests: 1,
    client_id: 1,
    room_id: 1,
    rate_id: null,
    hotel_id: 1,
    nights: 3,
    room_amount: 300000,
    services_amount: 0,
    total_amount: 300000,
    paid_amount: 0,
    balance: 300000,
    payment_status: 'UNPAID',
    ...parcial
  };
}

describe('huespedes.modelo', () => {
  it('deriva estado "En casa" cuando existe una reserva en CHECKED_IN', () => {
    const reservas: ReservationResponseI[] = [
      crearReservaBase({
        id: 10,
        status: 'CHECKED_OUT',
        start_date: '2026-11-10',
        end_date: '2026-11-12'
      }),
      crearReservaBase({
        id: 20,
        status: 'CHECKED_IN',
        start_date: '2026-12-02',
        end_date: '2026-12-06',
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
      }),
      crearReservaBase({
        id: 30,
        status: 'CONFIRMED',
        start_date: '2026-12-20',
        end_date: '2026-12-22'
      })
    ];

    const resumen = derivarEstadoHuesped(reservas);
    expect(resumen.estadoActual).toBe('en_casa');
    expect(resumen.etiquetaEstado).toBe('En casa');
    expect(resumen.estadoInsignia).toBe('CHECKED_IN');
    expect(resumen.habitacionActual).toBe('205');
    expect(resumen.reservaActivaId).toBe(20);
    expect(resumen.totalEstancias).toBe(3);
    expect(resumen.ultimaEstancia).toBe('2026-12-02');
    expect(resumen.esProxima).toBeFalse();
  });

  it('deriva estado "Con reserva" cuando tiene reserva CONFIRMED o PENDING sin CHECKED_IN', () => {
    const reservas: ReservationResponseI[] = [
      crearReservaBase({
        id: 11,
        status: 'PENDING',
        start_date: '2026-12-18',
        end_date: '2026-12-20'
      }),
      crearReservaBase({
        id: 12,
        status: 'CONFIRMED',
        start_date: '2026-12-10',
        end_date: '2026-12-12',
        room: {
          id: 3,
          number: 103,
          floor: 1,
          capacity: 2,
          description: 'Habitación estándar',
          base_price: 120000,
          available: true,
          roomtype_id: 1,
          hotel_id: 1,
          status: 'ACTIVE'
        }
      })
    ];

    const resumen = derivarEstadoHuesped(reservas);
    expect(resumen.estadoActual).toBe('con_reserva');
    expect(resumen.etiquetaEstado).toBe('Con reserva');
    expect(resumen.estadoInsignia).toBe('CONFIRMED');
    expect(resumen.habitacionActual).toBe('103');
    expect(resumen.reservaActivaId).toBe(12);
    expect(resumen.ultimaEstancia).toBe('2026-12-10');
    expect(resumen.esProxima).toBeTrue();
  });

  it('deriva estado "Sin reserva" cuando solo hay estancias finalizadas o canceladas', () => {
    const reservas: ReservationResponseI[] = [
      crearReservaBase({
        id: 1,
        status: 'CHECKED_OUT',
        start_date: '2026-11-01',
        end_date: '2026-11-04'
      }),
      crearReservaBase({
        id: 2,
        status: 'CANCELLED',
        start_date: '2026-12-15',
        end_date: '2026-12-17'
      })
    ];

    const resumen = derivarEstadoHuesped(reservas);
    expect(resumen.estadoActual).toBe('sin_reserva');
    expect(resumen.etiquetaEstado).toBe('Sin reserva');
    expect(resumen.habitacionActual).toBeNull();
    expect(resumen.reservaActivaId).toBeNull();
    expect(resumen.totalEstancias).toBe(1);
    expect(resumen.ultimaEstancia).toBe('2026-11-04');
  });

  it('calcula total en estancias y saldo pendiente excluyendo reservas CANCELLED', () => {
    const reservas: ReservationResponseI[] = [
      crearReservaBase({
        id: 1,
        status: 'CHECKED_OUT',
        total_amount: 500000,
        paid_amount: 500000,
        balance: 0
      }),
      crearReservaBase({
        id: 2,
        status: 'CHECKED_IN',
        total_amount: 770000,
        paid_amount: 385000,
        balance: 385000
      }),
      crearReservaBase({
        id: 3,
        status: 'CANCELLED',
        total_amount: 999000,
        paid_amount: 0,
        balance: 999000
      })
    ];

    const finanzas = calcularResumenFinancieroHuesped(reservas);
    expect(finanzas.totalEstancias).toBe(2);
    expect(finanzas.totalEnEstancias).toBe(1270000);
    expect(finanzas.totalPagado).toBe(885000);
    expect(finanzas.saldoPendiente).toBe(385000);
  });

  it('extrae nacionalidades únicas y filtra huéspedes por nacionalidad', () => {
    const clientes: ClientResponseI[] = [
      {
        id: 1,
        first_name: 'Ana',
        last_name: 'Barros',
        document: 'CC-1',
        phone: '300',
        email: 'ana@posada.demo',
        nationality: 'Colombia',
        hotel_id: 1,
        status: 'ACTIVE'
      },
      {
        id: 2,
        first_name: 'Hans',
        last_name: 'Becker',
        document: 'P-2',
        phone: '301',
        email: 'hans@posada.demo',
        nationality: 'Alemania',
        hotel_id: 1,
        status: 'ACTIVE'
      }
    ];

    expect(nombreCompletoHuesped(clientes[0])).toBe('Ana Barros');
    expect(extraerNacionalidades(clientes)).toEqual(['Alemania', 'Colombia']);

    const filas = clientes.map((cliente) => ({ cliente }));
    expect(filtrarClientesPorNacionalidad(filas, 'todas').length).toBe(2);
    expect(filtrarClientesPorNacionalidad(filas, 'Alemania').map((f) => f.cliente.id)).toEqual([2]);
  });
});
