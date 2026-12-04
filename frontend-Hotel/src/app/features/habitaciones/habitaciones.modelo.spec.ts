import { HttpErrorResponse } from '@angular/common/http';
import { ReservationResponseI } from '../../models/Reservation';
import { RoomResponseI } from '../../models/Room';
import { RoomTypeResponseI } from '../../models/RoomType';
import {
  agruparHabitacionesPorPiso,
  calcularEstadoHabitacionHoy,
  contarPorEstado,
  extraerErroresCampos,
  extraerMensajeError,
  filtrarHabitaciones,
  sumarDiasYmd
} from './habitaciones.modelo';

const TIPO_SENCILLA: RoomTypeResponseI = {
  id: 1,
  name: 'Sencilla',
  description: 'Habitación sencilla',
  max_people: 2,
  includes_breakfast: false,
  status: 'ACTIVE'
};

const TIPO_DOBLE: RoomTypeResponseI = {
  id: 2,
  name: 'Doble',
  description: 'Habitación doble',
  max_people: 3,
  includes_breakfast: false,
  status: 'ACTIVE'
};

function crearHabitacion(overrides: Partial<RoomResponseI> = {}): RoomResponseI {
  return {
    id: 1,
    number: 101,
    floor: 1,
    capacity: 2,
    description: 'Habitación estándar',
    base_price: 180000,
    available: true,
    hotel_id: 1,
    roomtype_id: 1,
    status: 'ACTIVE',
    roomtype: TIPO_SENCILLA,
    ...overrides
  };
}

function crearReserva(overrides: Partial<ReservationResponseI> = {}): ReservationResponseI {
  return {
    id: 10,
    reservation_date: '2026-12-01',
    start_date: '2026-12-02',
    end_date: '2026-12-06',
    number_of_guests: 2,
    client_id: 1,
    room_id: 1,
    rate_id: null,
    hotel_id: 1,
    status: 'CHECKED_IN',
    nights: 4,
    room_amount: 720000,
    services_amount: 0,
    total_amount: 720000,
    paid_amount: 720000,
    balance: 0,
    payment_status: 'PAID',
    client: {
      id: 1,
      first_name: 'Mariana',
      last_name: 'Pacheco',
      document: '1001',
      phone: '3000000001',
      email: 'mariana@posada.test',
      nationality: 'Colombia',
      hotel_id: 1,
      status: 'ACTIVE'
    },
    ...overrides
  };
}

describe('habitaciones.modelo', () => {
  const hoy = '2026-12-04';

  it('suma días YYYY-MM-DD sin desplazamiento de zona horaria', () => {
    expect(sumarDiasYmd('2026-12-04', 1)).toBe('2026-12-05');
    expect(sumarDiasYmd('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('calcula los cinco estados operativos de hoy a partir de disponibilidad y reservas', () => {
    const habLibre = crearHabitacion({ id: 1, number: 101 });
    const habLlega = crearHabitacion({ id: 2, number: 102 });
    const habOcupada = crearHabitacion({ id: 3, number: 103 });
    const habSaleConSaldo = crearHabitacion({ id: 4, number: 304, floor: 3 });
    const habFuera = crearHabitacion({
      id: 5,
      number: 306,
      floor: 3,
      available: false,
      description: 'Mantenimiento de aire'
    });

    const reservas: ReservationResponseI[] = [
      // 101 solo tuvo un checkout hoy: queda libre
      crearReserva({
        id: 1,
        room_id: 1,
        status: 'CHECKED_OUT',
        start_date: '2026-12-01',
        end_date: '2026-12-04'
      }),
      // 102 tuvo checkout hoy y además tiene llegada confirmada hoy: llega
      crearReserva({
        id: 2,
        room_id: 2,
        status: 'CHECKED_OUT',
        start_date: '2026-12-01',
        end_date: '2026-12-04'
      }),
      crearReserva({
        id: 3,
        room_id: 2,
        status: 'CONFIRMED',
        start_date: '2026-12-04',
        end_date: '2026-12-07'
      }),
      // 103 en casa hoy y con próxima llegada mañana
      crearReserva({
        id: 4,
        room_id: 3,
        status: 'CHECKED_IN',
        start_date: '2026-12-02',
        end_date: '2026-12-05'
      }),
      crearReserva({
        id: 5,
        room_id: 3,
        status: 'CONFIRMED',
        start_date: '2026-12-05',
        end_date: '2026-12-08'
      }),
      // 304 sale hoy con saldo pendiente
      crearReserva({
        id: 6,
        room_id: 4,
        status: 'CHECKED_IN',
        start_date: '2026-12-02',
        end_date: '2026-12-04',
        balance: 186000,
        payment_status: 'PARTIAL'
      }),
      // 306 marcada fuera de servicio prevalece sobre reservas
      crearReserva({
        id: 7,
        room_id: 5,
        status: 'CONFIRMED',
        start_date: '2026-12-04',
        end_date: '2026-12-06'
      })
    ];

    const estado101 = calcularEstadoHabitacionHoy(habLibre, reservas, hoy);
    const estado102 = calcularEstadoHabitacionHoy(habLlega, reservas, hoy);
    const estado103 = calcularEstadoHabitacionHoy(habOcupada, reservas, hoy);
    const estado304 = calcularEstadoHabitacionHoy(habSaleConSaldo, reservas, hoy);
    const estado306 = calcularEstadoHabitacionHoy(habFuera, reservas, hoy);

    expect(estado101.estadoHoy).toBe('libre');
    expect(estado101.proximaLlegada).toBeNull();

    expect(estado102.estadoHoy).toBe('llega');
    expect(estado102.reservaActual?.id).toBe(3);
    expect(estado102.proximaLlegada).toBe('2026-12-04');

    expect(estado103.estadoHoy).toBe('ocupada');
    expect(estado103.reservaActual?.id).toBe(4);
    expect(estado103.proximasReservas.map((r) => r.id)).toEqual([5]);
    expect(estado103.proximaLlegada).toBe('2026-12-05');

    expect(estado304.estadoHoy).toBe('sale');
    expect(estado304.alertaSaldo).toBeTrue();
    expect(estado304.subtituloLlavero).toContain('186.000');

    expect(estado306.estadoHoy).toBe('fuera');
  });

  it('agrupa habitaciones por piso ascendente y ordena por número dentro de cada piso', () => {
    const lista = [
      crearHabitacion({ id: 3, number: 205, floor: 2, roomtype_id: 2, roomtype: TIPO_DOBLE }),
      crearHabitacion({ id: 2, number: 105, floor: 1, roomtype_id: 2, roomtype: TIPO_DOBLE }),
      crearHabitacion({ id: 1, number: 101, floor: 1, roomtype_id: 1, roomtype: TIPO_SENCILLA })
    ].map((room) => calcularEstadoHabitacionHoy(room, [], hoy));

    const grupos = agruparHabitacionesPorPiso(lista);

    expect(grupos.length).toBe(2);
    expect(grupos[0].piso).toBe('1');
    expect(grupos[0].etiquetaPiso).toBe('Piso 1');
    expect(grupos[0].habitaciones.map((h) => h.room.number)).toEqual([101, 105]);
    expect(grupos[1].piso).toBe('2');
    expect(grupos[1].habitaciones.map((h) => h.room.number)).toEqual([205]);
  });

  it('filtra por estado, tipo de habitación y piso y calcula conteos por estado', () => {
    const hab101 = calcularEstadoHabitacionHoy(
      crearHabitacion({ id: 1, number: 101, floor: 1, roomtype_id: 1, roomtype: TIPO_SENCILLA }),
      [],
      hoy
    );
    const hab102 = calcularEstadoHabitacionHoy(
      crearHabitacion({ id: 2, number: 102, floor: 1, roomtype_id: 2, roomtype: TIPO_DOBLE }),
      [crearReserva({ id: 11, room_id: 2, status: 'CHECKED_IN', start_date: '2026-12-03', end_date: '2026-12-06' })],
      hoy
    );
    const hab201 = calcularEstadoHabitacionHoy(
      crearHabitacion({ id: 3, number: 201, floor: 2, roomtype_id: 2, roomtype: TIPO_DOBLE, available: false }),
      [],
      hoy
    );

    const todas = [hab101, hab102, hab201];
    expect(contarPorEstado(todas)).toEqual({
      todas: 3,
      libre: 1,
      ocupada: 1,
      llega: 0,
      sale: 0,
      fuera: 1
    });

    expect(
      filtrarHabitaciones(todas, { estado: 'ocupada', roomtypeId: null, floor: null }).map(
        (h) => h.room.number
      )
    ).toEqual([102]);

    expect(
      filtrarHabitaciones(todas, { estado: 'todas', roomtypeId: 2, floor: '2' }).map(
        (h) => h.room.number
      )
    ).toEqual([201]);
  });

  it('extrae errores de validación 400 y asigna conflicto 409 al campo number', () => {
    const err400 = new HttpErrorResponse({
      status: 400,
      error: { error: 'Datos inválidos', fields: { floor: 'El piso debe ser un entero' } }
    });
    expect(extraerErroresCampos(err400)).toEqual({ floor: 'El piso debe ser un entero' });
    expect(extraerMensajeError(err400, 'Fallback')).toBe('Datos inválidos');

    const err409 = new HttpErrorResponse({
      status: 409,
      error: { error: 'Ya existe una habitación con el número 101 en este hotel' }
    });
    expect(extraerErroresCampos(err409)).toEqual({
      number: 'Ya existe una habitación con el número 101 en este hotel'
    });
  });
});
