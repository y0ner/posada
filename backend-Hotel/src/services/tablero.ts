import { Op } from "sequelize";
import { PaymentStatus, ReservationStatus } from "../domain/reservas";
import {
  AlertaTablero,
  IngresosTablero,
  ProximoDia,
  ReservaResumida,
  alertas,
  calcularTasaOcupacion,
  clasificarDia,
  habitacionesOcupadas,
  ingresosPorMes,
  proximosDias,
  sumarDiasYmd,
} from "../domain/tablero";
import { Client } from "../models/Client";
import { Payment } from "../models/Payment";
import { Reservation } from "../models/Reservation";
import { ReservationService } from "../models/ReservationService";
import { Room } from "../models/Room";
import { RoomType } from "../models/RoomType";
import { serializarReserva } from "./reservas";

export interface TableroDelDia {
  date: string;
  rooms_total: number;
  occupied: number;
  out_of_service: number;
  occupancy_rate: number;
  arrivals: ReservaResumida[];
  departures: ReservaResumida[];
  in_house: ReservaResumida[];
  revenue: IngresosTablero;
  upcoming: ProximoDia[];
  alerts: AlertaTablero[];
}

function rangoPagosDosMesesUtc(fecha: string): { desde: Date; hasta: Date } {
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));
  const anioPrevio = mes === 1 ? anio - 1 : anio;
  const mesPrevio = mes === 1 ? 12 : mes - 1;

  return {
    desde: new Date(Date.UTC(anioPrevio, mesPrevio - 1, 1, 0, 0, 0, 0)),
    hasta: new Date(Date.UTC(anio, mes, 0, 23, 59, 59, 999)),
  };
}

function aReservaResumida(reserva: Reservation): ReservaResumida {
  const serializada = serializarReserva(reserva, { detalle: false }) as {
    id: number;
    room: {
      id: number;
      number: number;
      floor: number;
      roomtype: { name: string } | null;
    } | null;
    client: {
      id: number;
      first_name: string;
      last_name: string;
    } | null;
    start_date: string;
    end_date: string;
    nights: number;
    number_of_guests: number;
    status: ReservationStatus;
    total_amount: number;
    balance: number;
    payment_status: PaymentStatus;
  };

  return {
    id: serializada.id,
    room: {
      id: serializada.room?.id ?? reserva.room_id,
      number: Number(serializada.room?.number ?? 0),
      floor: Number(serializada.room?.floor ?? 0),
      roomtype: {
        name: serializada.room?.roomtype?.name ?? "",
      },
    },
    client: {
      id: serializada.client?.id ?? reserva.client_id,
      first_name: serializada.client?.first_name ?? "",
      last_name: serializada.client?.last_name ?? "",
    },
    start_date: serializada.start_date,
    end_date: serializada.end_date,
    nights: serializada.nights,
    number_of_guests: Number(serializada.number_of_guests),
    status: serializada.status,
    total_amount: Number(serializada.total_amount),
    balance: Number(serializada.balance),
    payment_status: serializada.payment_status,
  };
}

/** Construye el resumen operativo y financiero del día para el hotel indicado. */
export async function tableroDelDia(
  hotelId: number,
  fecha: string,
): Promise<TableroDelDia> {
  const limiteFin = sumarDiasYmd(fecha, 8);
  const { desde, hasta } = rangoPagosDosMesesUtc(fecha);

  const [habitaciones, reservas, pagos] = await Promise.all([
    Room.findAll({
      where: { hotel_id: hotelId, status: "ACTIVE" },
      attributes: ["id", "available"],
    }),
    Reservation.findAll({
      where: {
        hotel_id: hotelId,
        status: { [Op.ne]: "CANCELLED" },
        start_date: { [Op.lt]: limiteFin },
        end_date: { [Op.gte]: fecha },
      },
      include: [
        { model: Client },
        { model: Room, include: [{ model: RoomType }] },
        { model: ReservationService, where: { status: "ACTIVE" }, required: false },
        { model: Payment },
      ],
      order: [
        ["start_date", "ASC"],
        ["id", "ASC"],
      ],
    }),
    Payment.findAll({
      where: {
        status: "ACTIVE",
        payment_date: {
          [Op.gte]: desde,
          [Op.lte]: hasta,
        },
      },
      include: [
        {
          model: Reservation,
          where: { hotel_id: hotelId },
          required: true,
          attributes: [],
        },
      ],
      attributes: ["amount", "method", "payment_date", "status"],
    }),
  ]);

  const roomsTotal = habitaciones.length;
  const outOfService = habitaciones.filter((h) => !Boolean(h.available)).length;

  const resumidas = reservas.map(aReservaResumida);
  const occupied = habitacionesOcupadas(fecha, resumidas);
  const occupancyRate = calcularTasaOcupacion(occupied, roomsTotal);
  const { arrivals, departures, in_house } = clasificarDia(fecha, resumidas);

  const revenue = ingresosPorMes(
    pagos.map((p) => ({
      amount: Number(p.amount),
      method: p.method,
      payment_date: p.payment_date,
      status: p.status,
    })),
    fecha,
  );

  const upcoming = proximosDias(fecha, resumidas, 7);
  const alerts = alertas(fecha, departures);

  return {
    date: fecha,
    rooms_total: roomsTotal,
    occupied,
    out_of_service: outOfService,
    occupancy_rate: occupancyRate,
    arrivals,
    departures,
    in_house,
    revenue,
    upcoming,
    alerts,
  };
}
