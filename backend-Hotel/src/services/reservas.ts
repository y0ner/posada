import { Request } from "express";
import { Model, Op, Transaction } from "sequelize";
import { z } from "zod";
import { conflicto, noEncontrado, solicitudInvalida } from "../http/errores";
import { hotelActivo, puedeVerHotel } from "../http/sesion";
import { validar } from "../http/validar";
import { Checkin } from "../models/Checkin";
import { Checkout } from "../models/Checkout";
import { Client } from "../models/Client";
import { Payment } from "../models/Payment";
import { Rate } from "../models/Rate";
import { Reservation } from "../models/Reservation";
import { ReservationService } from "../models/ReservationService";
import { Room } from "../models/Room";
import { RoomType } from "../models/RoomType";
import { Season } from "../models/Season";
import { Service } from "../models/Service";
import {
  ESTADOS_QUE_OCUPAN,
  TarifaPlano,
  TemporadaPlano,
  aFechaYmd,
  calcularMontos,
  cotizar,
  esFechaValidaYmd,
  nochesEntre,
  redondear,
} from "../domain/reservas";

const PATRON_SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const fechaYmdSchema = z
  .string()
  .regex(PATRON_SOLO_FECHA, "Formato de fecha esperado: YYYY-MM-DD")
  .refine(esFechaValidaYmd, "Fecha inválida");

export const fechaHoraOpcionalSchema = z
  .string()
  .trim()
  .min(1, "Fecha u hora inválida")
  .refine((valor) => !Number.isNaN(Date.parse(valor)), "Fecha u hora inválida")
  .transform((valor) => new Date(valor));

export interface ConflictoReserva {
  id: number;
  start_date: string;
  end_date: string;
  status: string;
}

export interface CotizacionReservaParams {
  roomId: number;
  startDate: string;
  endDate: string;
  guests: number;
  excludeId?: number;
  hotelIdPermitido?: number | null;
  transaction?: Transaction;
}

export interface DisponibilidadParams {
  hotelId: number;
  startDate: string;
  endDate: string;
  guests?: number;
}

/** Valida y convierte un parámetro de ruta numérico en entero positivo. */
export function leerIdParam(valor: unknown, campo = "id"): number {
  const texto = Array.isArray(valor) ? valor[0] : valor;
  const numero = Number(texto);
  if (!Number.isInteger(numero) || numero <= 0) {
    throw solicitudInvalida("Identificador inválido", {
      [campo]: "Debe ser un entero positivo",
    });
  }
  return numero;
}

/** Construye un filtro Sequelize para columnas DATE a partir de fechas from/to. */
export function construirFiltroFechaHora(from?: string, to?: string) {
  if (!from && !to) return undefined;

  const parsearLimite = (valor: string, finDeDia: boolean): Date => {
    if (PATRON_SOLO_FECHA.test(valor)) {
      if (!esFechaValidaYmd(valor)) {
        throw solicitudInvalida("Rango de fechas inválido", {
          [finDeDia ? "to" : "from"]: "Fecha inválida",
        });
      }
      return new Date(`${valor}T${finDeDia ? "23:59:59.999" : "00:00:00.000"}Z`);
    }
    const ms = Date.parse(valor);
    if (Number.isNaN(ms)) {
      throw solicitudInvalida("Rango de fechas inválido", {
        [finDeDia ? "to" : "from"]: "Fecha inválida",
      });
    }
    return new Date(ms);
  };

  const filtro: Record<symbol, Date> = {};
  const desde = from ? parsearLimite(from, false) : undefined;
  const hasta = to ? parsearLimite(to, true) : undefined;

  if (desde && hasta && desde.getTime() > hasta.getTime()) {
    throw solicitudInvalida("Rango de fechas inválido", {
      to: "Debe ser mayor o igual a from",
    });
  }

  if (desde) filtro[Op.gte] = desde;
  if (hasta) filtro[Op.lte] = hasta;
  return filtro;
}

function aObjetoPlano(modelo: Model): Record<string, unknown> {
  return modelo.get({ plain: true }) as unknown as Record<string, unknown>;
}

/** Calcula la capacidad efectiva de una habitación combinando su capacidad y la de su tipo. */
export function capacidadMaximaHabitacion(room: Room, roomtype?: RoomType | null): number {
  const tipo = roomtype ?? ((aObjetoPlano(room).RoomType as RoomType | undefined) ?? null);
  return tipo ? Math.min(room.capacity, tipo.max_people) : room.capacity;
}

/** Serializa una habitación incluyendo roomtype en minúsculas y base_price numérico. */
export function serializarHabitacion(room: Room) {
  const plano = aObjetoPlano(room);
  const roomtype = plano.RoomType ?? plano.roomtype ?? null;
  delete plano.RoomType;
  return {
    ...plano,
    base_price: Number(plano.base_price),
    roomtype,
  };
}

/** Serializa un servicio agregado a una reserva garantizando montos numéricos. */
export function serializarItemServicio(item: ReservationService) {
  const plano = aObjetoPlano(item);
  const servicioCrudo = (plano.Service ?? plano.service) as Record<string, unknown> | undefined;
  const resultado: Record<string, unknown> = {
    id: plano.id,
    quantity: plano.quantity,
    unit_price: Number(plano.unit_price),
    reservation_id: plano.reservation_id,
    service_id: plano.service_id,
    status: plano.status,
  };
  if (servicioCrudo !== undefined) {
    resultado.service = servicioCrudo
      ? { ...servicioCrudo, price: Number(servicioCrudo.price) }
      : null;
  }
  return resultado;
}

/** Serializa un pago garantizando amount numérico y clave reservation en minúsculas. */
export function serializarPago(pago: Payment) {
  const plano = aObjetoPlano(pago);
  const reserva = plano.Reservation as Record<string, unknown> | undefined;
  delete plano.Reservation;
  return {
    ...plano,
    amount: Number(plano.amount),
    ...(reserva !== undefined ? { reservation: reserva } : {}),
  };
}

/** Calcula los montos de una instancia de Reservation con sus items y pagos cargados. */
export function calcularMontosDeReserva(reserva: Reservation) {
  const plano = aObjetoPlano(reserva);
  const rawServices = (plano.ReservationServices ?? plano.services ?? []) as Array<
    Record<string, unknown>
  >;
  const rawPayments = (plano.Payments ?? plano.payments ?? []) as Array<
    Record<string, unknown>
  >;
  return calcularMontos(
    Number(plano.room_amount ?? 0),
    rawServices.map((s) => ({
      quantity: Number(s.quantity),
      unit_price: Number(s.unit_price),
      status: s.status as string | undefined,
    })),
    rawPayments.map((p) => ({
      amount: Number(p.amount),
      status: p.status as string | undefined,
    })),
  );
}

/** Serializa una reserva añadiendo sus campos calculados y relaciones en minúsculas. */
export function serializarReserva(
  reserva: Reservation,
  opciones: { detalle?: boolean } = {},
) {
  const incluirDetalle = opciones.detalle ?? true;
  const plano = aObjetoPlano(reserva);
  const startDate = plano.start_date ? aFechaYmd(plano.start_date as string | Date) : "";
  const endDate = plano.end_date ? aFechaYmd(plano.end_date as string | Date) : "";
  const nights = startDate && endDate ? nochesEntre(startDate, endDate).length : 0;
  const roomAmount = Number(plano.room_amount ?? 0);

  const rawServices = (plano.ReservationServices ?? plano.services ?? []) as Array<
    Record<string, unknown>
  >;
  const activeServices = rawServices
    .filter((item) => !item.status || item.status === "ACTIVE")
    .map((item) => {
      const serviceRaw = (item.Service ?? item.service) as Record<string, unknown> | undefined;
      const mapped: Record<string, unknown> = {
        id: item.id,
        quantity: Number(item.quantity),
        unit_price: Number(item.unit_price),
        reservation_id: item.reservation_id,
        service_id: item.service_id,
        status: item.status,
      };
      if (serviceRaw !== undefined) {
        mapped.service = serviceRaw
          ? { ...serviceRaw, price: Number(serviceRaw.price) }
          : null;
      }
      return mapped;
    });

  const rawPayments = (plano.Payments ?? plano.payments ?? []) as Array<
    Record<string, unknown>
  >;
  const payments = rawPayments.map((pago) => ({
    ...pago,
    amount: Number(pago.amount),
  }));

  const montos = calcularMontosDeReserva(reserva);

  const resultado: Record<string, unknown> = {
    id: plano.id,
    reservation_date: plano.reservation_date ?? null,
    start_date: startDate,
    end_date: endDate,
    checkin_date: plano.checkin_date ?? null,
    checkout_date: plano.checkout_date ?? null,
    number_of_guests: plano.number_of_guests,
    room_amount: redondear(roomAmount),
    notes: plano.notes ?? null,
    client_id: plano.client_id,
    room_id: plano.room_id,
    rate_id: plano.rate_id ?? null,
    hotel_id: plano.hotel_id,
    status: plano.status,
    nights,
    ...montos,
  };

  if ("Client" in plano || "client" in plano) {
    resultado.client = plano.Client ?? plano.client ?? null;
  }

  if ("Room" in plano || "room" in plano) {
    const rawRoom = (plano.Room ?? plano.room) as Record<string, unknown> | null | undefined;
    if (rawRoom) {
      const roomtype = rawRoom.RoomType ?? rawRoom.roomtype ?? null;
      const roomClean: Record<string, unknown> = {
        ...rawRoom,
        base_price: Number(rawRoom.base_price),
        roomtype,
      };
      delete roomClean.RoomType;
      resultado.room = roomClean;
    } else {
      resultado.room = null;
    }
  }

  if (incluirDetalle) {
    if ("ReservationServices" in plano || "services" in plano) {
      resultado.services = activeServices;
    }
    if ("Payments" in plano || "payments" in plano) {
      resultado.payments = payments;
    }
    if ("Checkin" in plano || "checkin" in plano) {
      resultado.checkin = plano.Checkin ?? plano.checkin ?? null;
    }
    if ("Checkout" in plano || "checkout" in plano) {
      resultado.checkout = plano.Checkout ?? plano.checkout ?? null;
    }
  }

  return resultado;
}

/** Carga temporadas y tarifas activas de un hotel convertidas a tipos planos seguros. */
export async function cargarTemporadasYTarifas(
  hotelId: number,
  roomtypeId?: number,
  transaction?: Transaction,
): Promise<{ temporadas: TemporadaPlano[]; tarifas: TarifaPlano[] }> {
  const seasons = await Season.findAll({
    where: { hotel_id: hotelId, status: "ACTIVE" },
    transaction,
  });

  const temporadas: TemporadaPlano[] = seasons.map((season) => ({
    id: (season as unknown as { id: number }).id,
    start_date: aFechaYmd(season.start_date as string | Date),
    end_date: aFechaYmd(season.end_date as string | Date),
    price_multiplier: Number(season.price_multiplier),
    status: season.status,
  }));

  if (temporadas.length === 0) {
    return { temporadas, tarifas: [] };
  }

  const seasonIds = temporadas.map((t) => t.id);
  const whereRate: Record<string, unknown> = {
    status: "ACTIVE",
    season_id: { [Op.in]: seasonIds },
  };
  if (roomtypeId !== undefined) {
    whereRate.roomtype_id = roomtypeId;
  }

  const rates = await Rate.findAll({
    where: whereRate,
    transaction,
  });

  const tarifas: TarifaPlano[] = rates.map((rate) => ({
    id: (rate as unknown as { id: number }).id,
    season_id: rate.season_id,
    roomtype_id: rate.roomtype_id,
    amount: Number(rate.amount),
    currency: rate.currency,
    status: rate.status,
  }));

  return { temporadas, tarifas };
}

/** Busca reservas activas que ocupen la habitación en [startDate, endDate). */
export async function buscarConflictosReserva(
  roomId: number,
  startDate: string,
  endDate: string,
  excludeId?: number,
  transaction?: Transaction,
): Promise<ConflictoReserva[]> {
  const where: Record<string | symbol, unknown> = {
    room_id: roomId,
    status: { [Op.in]: [...ESTADOS_QUE_OCUPAN] },
    [Op.and]: [
      { start_date: { [Op.lt]: endDate } },
      { end_date: { [Op.gt]: startDate } },
    ],
  };

  if (excludeId !== undefined) {
    where.id = { [Op.ne]: excludeId };
  }

  const conflictos = await Reservation.findAll({
    where,
    attributes: ["id", "start_date", "end_date", "status"],
    order: [["start_date", "ASC"]],
    transaction,
  });

  return conflictos.map((c) => ({
    id: c.id,
    start_date: aFechaYmd(c.start_date as string | Date),
    end_date: aFechaYmd(c.end_date as string | Date),
    status: c.status,
  }));
}

/** Carga habitación, tipo, temporadas y tarifas activas para cotizar una estancia. */
export async function cotizarReserva({
  roomId,
  startDate,
  endDate,
  guests,
  excludeId,
  hotelIdPermitido,
  transaction,
}: CotizacionReservaParams) {
  const room = await Room.findByPk(roomId, {
    include: [{ model: RoomType }],
    transaction,
  });

  if (
    !room ||
    (hotelIdPermitido !== undefined &&
      hotelIdPermitido !== null &&
      room.hotel_id !== hotelIdPermitido)
  ) {
    throw noEncontrado("Habitación");
  }

  const capacidad = capacidadMaximaHabitacion(room);
  if (guests > capacidad) {
    throw solicitudInvalida(
      `La capacidad máxima de la habitación es de ${capacidad} huéspedes`,
      { number_of_guests: `Máximo ${capacidad} huéspedes` },
    );
  }

  const conflicts = await buscarConflictosReserva(
    roomId,
    startDate,
    endDate,
    excludeId,
    transaction,
  );

  const { temporadas, tarifas } = await cargarTemporadasYTarifas(
    room.hotel_id,
    room.roomtype_id,
    transaction,
  );

  const resultado = cotizar(
    startDate,
    endDate,
    { basePrice: Number(room.base_price), roomtypeId: room.roomtype_id },
    temporadas,
    tarifas,
  );

  const primeraTarifaId = resultado.breakdown.find((n) => n.rate_id !== null)?.rate_id;
  const currency =
    (primeraTarifaId
      ? tarifas.find((t) => t.id === primeraTarifaId)?.currency
      : undefined) || "COP";

  return {
    available: room.status === "ACTIVE" && conflicts.length === 0,
    conflicts,
    nights: resultado.nights,
    breakdown: resultado.breakdown,
    room_amount: resultado.room_amount,
    currency,
  };
}

/** Lista las habitaciones activas disponibles en un hotel para un rango y huéspedes. */
export async function habitacionesDisponibles({
  hotelId,
  startDate,
  endDate,
  guests,
}: DisponibilidadParams) {
  const rooms = await Room.findAll({
    where: { hotel_id: hotelId, status: "ACTIVE" },
    include: [{ model: RoomType }],
    order: [["number", "ASC"]],
  });

  const candidatas =
    guests !== undefined
      ? rooms.filter((room) => guests <= capacidadMaximaHabitacion(room))
      : rooms;

  if (candidatas.length === 0) return [];

  const roomIds = candidatas.map((r) => (r as unknown as { id: number }).id);
  const ocupadas = await Reservation.findAll({
    where: {
      hotel_id: hotelId,
      room_id: { [Op.in]: roomIds },
      status: { [Op.in]: [...ESTADOS_QUE_OCUPAN] },
      [Op.and]: [
        { start_date: { [Op.lt]: endDate } },
        { end_date: { [Op.gt]: startDate } },
      ],
    },
    attributes: ["room_id"],
  });

  const idsOcupadas = new Set(ocupadas.map((r) => r.room_id));
  const libres = candidatas.filter(
    (room) => !idsOcupadas.has((room as unknown as { id: number }).id),
  );

  if (libres.length === 0) return [];

  const { temporadas, tarifas } = await cargarTemporadasYTarifas(hotelId);

  return libres.map((room) => {
    const cotizacion = cotizar(
      startDate,
      endDate,
      { basePrice: Number(room.base_price), roomtypeId: room.roomtype_id },
      temporadas,
      tarifas,
    );
    return {
      room: serializarHabitacion(room),
      nights: cotizacion.nights,
      room_amount: cotizacion.room_amount,
    };
  });
}

/** Carga una reserva por id con sus relaciones para responder en detalle o resumen. */
export async function cargarReservaConRelaciones(
  id: number,
  opciones: { detalle?: boolean; transaction?: Transaction } = {},
): Promise<Reservation | null> {
  const detalle = opciones.detalle ?? false;
  const include: any[] = [
    { model: Client },
    { model: Room, include: [{ model: RoomType }] },
    {
      model: ReservationService,
      where: { status: "ACTIVE" },
      required: false,
      ...(detalle ? { include: [{ model: Service }] } : {}),
    },
    { model: Payment },
  ];

  if (detalle) {
    include.push({ model: Checkin }, { model: Checkout });
  }

  return Reservation.findByPk(id, {
    include,
    transaction: opciones.transaction,
  });
}

/** Busca una reserva por id y verifica que el usuario pueda ver su hotel. */
export async function obtenerReservaAutorizada(
  id: number,
  req: Request,
  opciones: { conMontos?: boolean; transaction?: Transaction } = {},
): Promise<Reservation> {
  const include = opciones.conMontos
    ? [
        { model: ReservationService, where: { status: "ACTIVE" }, required: false },
        { model: Payment },
      ]
    : undefined;

  const reserva = await Reservation.findByPk(id, {
    include,
    transaction: opciones.transaction,
  });

  if (!reserva || !puedeVerHotel(req, reserva.hotel_id)) {
    throw noEncontrado("Reserva");
  }

  return reserva;
}

export interface EstanciaValidadaParams {
  req: Request;
  hotelIdEsperado?: number;
  clientId: number;
  roomId: number;
  startDate: string;
  endDate: string;
  guests: number;
  excludeId?: number;
  verificarClienteActivo?: boolean;
  transaction?: Transaction;
}

/** Valida habitación, cliente, capacidad y solape de una estancia y calcula su cotización. */
export async function validarYCotizarEstancia({
  req,
  hotelIdEsperado,
  clientId,
  roomId,
  startDate,
  endDate,
  guests,
  excludeId,
  verificarClienteActivo = true,
  transaction,
}: EstanciaValidadaParams) {
  const room = await Room.findByPk(roomId, {
    include: [{ model: RoomType }],
    transaction,
  });

  if (!room || !puedeVerHotel(req, room.hotel_id)) {
    throw noEncontrado("Habitación");
  }
  if (hotelIdEsperado !== undefined && room.hotel_id !== hotelIdEsperado) {
    throw conflicto("La habitación no pertenece al hotel seleccionado");
  }
  if (room.status !== "ACTIVE") {
    throw conflicto("La habitación no está disponible para reservar");
  }

  const client = await Client.findByPk(clientId, { transaction });
  if (!client || !puedeVerHotel(req, client.hotel_id)) {
    throw noEncontrado("Cliente");
  }
  if (verificarClienteActivo && client.status !== "ACTIVE") {
    throw conflicto("El cliente no está activo");
  }
  if (client.hotel_id !== room.hotel_id) {
    throw conflicto("El cliente no pertenece al hotel de la habitación");
  }

  const capacidad = capacidadMaximaHabitacion(room);
  if (guests > capacidad) {
    throw solicitudInvalida(
      `La capacidad máxima de la habitación es de ${capacidad} huéspedes`,
      { number_of_guests: `Máximo ${capacidad} huéspedes` },
    );
  }

  const conflictos = await buscarConflictosReserva(
    roomId,
    startDate,
    endDate,
    excludeId,
    transaction,
  );
  if (conflictos.length > 0) {
    throw conflicto("La habitación no está disponible en las fechas seleccionadas");
  }

  const { temporadas, tarifas } = await cargarTemporadasYTarifas(
    room.hotel_id,
    room.roomtype_id,
    transaction,
  );
  const cotizacion = cotizar(
    startDate,
    endDate,
    { basePrice: Number(room.base_price), roomtypeId: room.roomtype_id },
    temporadas,
    tarifas,
  );

  return {
    hotelId: room.hotel_id,
    room_amount: cotizacion.room_amount,
    rate_id: cotizacion.breakdown[0]?.rate_id ?? null,
  };
}

const rangoFechaHoraQuerySchema = z.object({
  from: z.string().trim().min(1).optional(),
  to: z.string().trim().min(1).optional(),
});

/** Lista registros de check-in o check-out filtrados por hotel activo y rango de fechas. */
export async function listarRegistrosEstancia(
  modelo: typeof Checkin | typeof Checkout,
  req: Request,
) {
  const { from, to } = validar(rangoFechaHoraQuerySchema, req.query);
  const hotelId = hotelActivo(req);
  const filtroTiempo = construirFiltroFechaHora(from, to);

  const where: Record<string, unknown> = {};
  if (filtroTiempo) {
    where.time = filtroTiempo;
  }

  const registros = await (modelo as typeof Checkin).findAll({
    where,
    include: [
      {
        model: Reservation,
        where: { hotel_id: hotelId },
        attributes: ["id", "hotel_id", "client_id", "room_id", "start_date", "end_date", "status"],
      },
    ],
    order: [
      ["time", "DESC"],
      ["id", "DESC"],
    ],
  });

  return registros.map((registro) => {
    const plano = aObjetoPlano(registro);
    const reserva = plano.Reservation;
    delete plano.Reservation;
    return {
      ...plano,
      ...(reserva !== undefined ? { reservation: reserva } : {}),
    };
  });
}
