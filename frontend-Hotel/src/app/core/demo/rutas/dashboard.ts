import { formatDateOnly } from '../../utils/fecha';
import { aFechaYmd, nochesEntre } from '../dominio/reservas';
import { ReservaTableroResumen, construirTablero } from '../dominio/tablero';
import { RespuestaDemo } from '../tipos';
import {
  ContextoRutaDemo,
  ValidadorCampos,
  calcularMontosDeReserva,
  hotelActivo,
  leerFechaYmdOpcionalQuery,
  leerIdOpcionalQuery,
} from './comun';

export function getDashboard(ctx: ContextoRutaDemo): RespuestaDemo {
  const validador = new ValidadorCampos();
  const fechaParam = leerFechaYmdOpcionalQuery(ctx.peticion.query['date'], validador, 'date');
  leerIdOpcionalQuery(ctx.peticion.query['hotel_id'], validador, 'hotel_id', 'El hotel es inválido');
  validador.lanzarSiHayErrores();

  const fecha = fechaParam ?? formatDateOnly(ctx.obtenerHoy ? ctx.obtenerHoy() : new Date());
  const hotelId = hotelActivo(ctx);
  const estado = ctx.almacen.obtenerEstado();

  const habitaciones = estado.tables.rooms.filter((r) => r.hotel_id === hotelId);
  const roomTypesPorId = new Map(estado.tables.room_types.map((rt) => [rt.id, rt]));
  const roomsPorId = new Map(habitaciones.map((r) => [r.id, r]));
  const clientsPorId = new Map(estado.tables.clients.map((c) => [c.id, c]));

  const reservasHotel = estado.tables.reservations.filter((r) => r.hotel_id === hotelId);
  const idsReservasHotel = new Set(reservasHotel.map((r) => r.id));

  const resumenes: ReservaTableroResumen[] = reservasHotel
    .map((r) => {
      const room = roomsPorId.get(r.room_id);
      const roomType = room ? roomTypesPorId.get(room.roomtype_id) : undefined;
      const client = clientsPorId.get(r.client_id);
      const startDate = aFechaYmd(r.start_date);
      const endDate = aFechaYmd(r.end_date);
      const nights = nochesEntre(startDate, endDate).length;
      const montos = calcularMontosDeReserva(r, estado);

      return {
        id: r.id,
        room: {
          id: room?.id ?? r.room_id,
          number: room?.number ?? 0,
          floor: room?.floor ?? 0,
          roomtype: { name: roomType?.name ?? '' },
        },
        client: {
          id: client?.id ?? r.client_id,
          first_name: client?.first_name ?? '',
          last_name: client?.last_name ?? '',
        },
        start_date: startDate,
        end_date: endDate,
        nights,
        number_of_guests: r.number_of_guests,
        status: r.status,
        total_amount: montos.total_amount,
        balance: montos.balance,
        payment_status: montos.payment_status,
      };
    })
    .sort((a, b) => {
      if (a.room.number !== b.room.number) return a.room.number - b.room.number;
      return a.id - b.id;
    });

  const pagosHotel = estado.tables.payments.filter((p) =>
    idsReservasHotel.has(p.reservation_id),
  );

  return {
    status: 200,
    body: construirTablero(fecha, habitaciones, resumenes, pagosHotel),
  };
}
