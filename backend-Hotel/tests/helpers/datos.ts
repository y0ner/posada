import { Application } from "express";
import request from "supertest";
import { Hotel } from "../../src/models/Hotel";
import { User } from "../../src/models/authorization/User";
import { crearUsuarioConToken } from "./sesion";

let secuencia = 0;

function siguienteId(): number {
  secuencia += 1;
  return secuencia;
}

function sumarDiasIso(base: string, dias: number): string {
  const fecha = new Date(`${base}T00:00:00.000Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

function asegurarCreacion<T>(status: number, body: unknown, recurso: string): T {
  if (status !== 201) {
    throw new Error(
      `Fallo al crear ${recurso} en fábrica (status ${status}): ${JSON.stringify(body)}`,
    );
  }
  return body as T;
}

export interface HotelBody {
  id: number;
  name: string;
  address: string;
  city: string;
  country: string;
  phone: string | null;
  stars: number | null;
  status: "ACTIVE" | "INACTIVE";
}

export interface RoomTypeBody {
  id: number;
  name: string;
  description: string | null;
  max_people: number;
  includes_breakfast: boolean;
  status: "ACTIVE" | "INACTIVE";
}

export interface RoomBody {
  id: number;
  number: number;
  floor: number;
  capacity: number;
  description: string | null;
  base_price: number;
  available: boolean;
  roomtype_id: number;
  hotel_id: number;
  status: "ACTIVE" | "INACTIVE";
  roomtype?: RoomTypeBody | null;
}

export interface SeasonBody {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  price_multiplier: number;
  hotel_id: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface RateBody {
  id: number;
  amount: number;
  currency: string;
  description: string | null;
  refundable: boolean;
  season_id: number;
  roomtype_id: number;
  status: "ACTIVE" | "INACTIVE";
  season?: SeasonBody | null;
  roomtype?: RoomTypeBody | null;
}

export interface ClientBody {
  id: number;
  first_name: string;
  last_name: string;
  document: string;
  phone: string | null;
  email: string | null;
  nationality: string | null;
  hotel_id: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface ServiceBody {
  id: number;
  name: string;
  description: string | null;
  price: number;
  category: string | null;
  status: "ACTIVE" | "INACTIVE";
}

export interface ReservationBody {
  id: number;
  reservation_date: string | null;
  start_date: string;
  end_date: string;
  checkin_date: string | null;
  checkout_date: string | null;
  number_of_guests: number;
  room_amount: number;
  services_amount: number;
  total_amount: number;
  paid_amount: number;
  balance: number;
  payment_status: "UNPAID" | "PARTIAL" | "PAID";
  notes: string | null;
  client_id: number;
  room_id: number;
  rate_id: number | null;
  hotel_id: number;
  status: "PENDING" | "CONFIRMED" | "CHECKED_IN" | "CHECKED_OUT" | "CANCELLED";
}

export function authHeaders(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

/**
 * Crea el hotel inicial en base de datos y un usuario admin con su accessToken
 * para poder consumir el resto de fábricas por API.
 */
export async function crearAdminInicial(): Promise<{
  hotel: HotelBody;
  user: User;
  accessToken: string;
  headers: { Authorization: string };
}> {
  const n = siguienteId();
  const hotel = await Hotel.create({
    name: `Posada Base ${n}`,
    address: "Calle 1 # 10-20",
    city: "Riohacha",
    country: "Colombia",
    phone: "3000000000",
    stars: 4,
    status: "ACTIVE",
  });
  const { user, accessToken } = await crearUsuarioConToken({
    rol: "admin",
    hotelId: hotel.id,
  });

  return {
    hotel: hotel.toJSON() as HotelBody,
    user,
    accessToken,
    headers: authHeaders(accessToken),
  };
}

export async function crearHotel(
  app: Application,
  adminToken: string,
  overrides: Partial<{
    name: string;
    address: string;
    city: string;
    country: string;
    phone: string | null;
    stars: number | null;
    status: "ACTIVE" | "INACTIVE";
  }> = {},
): Promise<HotelBody> {
  const n = siguienteId();
  const res = await request(app)
    .post("/api/hotels")
    .set(authHeaders(adminToken))
    .send({
      name: `Hotel Prueba ${n}`,
      address: `Carrera ${n} # 5-10`,
      city: "Santa Marta",
      country: "Colombia",
      phone: "3001112233",
      stars: 4,
      status: "ACTIVE",
      ...overrides,
    });

  return asegurarCreacion<HotelBody>(res.status, res.body, "hotel");
}

export async function crearTipoHabitacion(
  app: Application,
  adminToken: string,
  overrides: Partial<{
    name: string;
    description: string | null;
    max_people: number;
    includes_breakfast: boolean;
    status: "ACTIVE" | "INACTIVE";
  }> = {},
): Promise<RoomTypeBody> {
  const n = siguienteId();
  const res = await request(app)
    .post("/api/room-types")
    .set(authHeaders(adminToken))
    .send({
      name: `Tipo ${n}`,
      description: "Tipo de habitación de prueba",
      max_people: 4,
      includes_breakfast: true,
      status: "ACTIVE",
      ...overrides,
    });

  return asegurarCreacion<RoomTypeBody>(res.status, res.body, "tipo de habitación");
}

export async function crearHabitacion(
  app: Application,
  adminToken: string,
  overrides: Partial<{
    number: number;
    floor: number;
    capacity: number;
    description: string | null;
    base_price: number;
    available: boolean;
    roomtype_id: number;
    hotel_id: number;
    status: "ACTIVE" | "INACTIVE";
  }> = {},
): Promise<RoomBody> {
  const n = siguienteId();
  const roomtypeId =
    overrides.roomtype_id ?? (await crearTipoHabitacion(app, adminToken)).id;

  const res = await request(app)
    .post("/api/rooms")
    .set(authHeaders(adminToken))
    .send({
      number: 100 + n,
      floor: 1,
      capacity: 4,
      description: "Habitación de prueba",
      base_price: 200000,
      available: true,
      status: "ACTIVE",
      ...overrides,
      roomtype_id: roomtypeId,
    });

  return asegurarCreacion<RoomBody>(res.status, res.body, "habitación");
}

export async function crearTemporada(
  app: Application,
  adminToken: string,
  overrides: Partial<{
    name: string;
    start_date: string;
    end_date: string;
    price_multiplier: number;
    hotel_id: number;
    status: "ACTIVE" | "INACTIVE";
  }> = {},
): Promise<SeasonBody> {
  const n = siguienteId();
  const inicioBase = sumarDiasIso("2028-01-01", (n - 1) * 10);
  const finBase = sumarDiasIso(inicioBase, 5);

  const res = await request(app)
    .post("/api/seasons")
    .set(authHeaders(adminToken))
    .send({
      name: `Temporada ${n}`,
      start_date: inicioBase,
      end_date: finBase,
      price_multiplier: 1.25,
      status: "ACTIVE",
      ...overrides,
    });

  return asegurarCreacion<SeasonBody>(res.status, res.body, "temporada");
}

export async function crearTarifa(
  app: Application,
  adminToken: string,
  overrides: Partial<{
    amount: number;
    currency: string;
    description: string | null;
    refundable: boolean;
    season_id: number;
    roomtype_id: number;
    status: "ACTIVE" | "INACTIVE";
  }> & { hotel_id?: number } = {},
): Promise<RateBody> {
  const { hotel_id: hotelId, ...rateOverrides } = overrides;
  const seasonId =
    rateOverrides.season_id ??
    (await crearTemporada(app, adminToken, hotelId ? { hotel_id: hotelId } : {})).id;
  const roomtypeId =
    rateOverrides.roomtype_id ?? (await crearTipoHabitacion(app, adminToken)).id;

  const res = await request(app)
    .post("/api/rates")
    .set(authHeaders(adminToken))
    .send({
      amount: 250000,
      currency: "COP",
      description: "Tarifa de prueba",
      refundable: true,
      status: "ACTIVE",
      ...rateOverrides,
      season_id: seasonId,
      roomtype_id: roomtypeId,
    });

  return asegurarCreacion<RateBody>(res.status, res.body, "tarifa");
}

export async function crearCliente(
  app: Application,
  token: string,
  overrides: Partial<{
    first_name: string;
    last_name: string;
    document: string;
    phone: string | null;
    email: string | null;
    nationality: string | null;
    hotel_id: number;
    status: "ACTIVE" | "INACTIVE";
  }> = {},
): Promise<ClientBody> {
  const n = siguienteId();
  const res = await request(app)
    .post("/api/clients")
    .set(authHeaders(token))
    .send({
      first_name: "Camila",
      last_name: `Daza ${n}`,
      document: `DOC-${n}`,
      phone: "3002223344",
      email: `huesped-${n}@pruebas.posada.local`,
      nationality: "CO",
      status: "ACTIVE",
      ...overrides,
    });

  return asegurarCreacion<ClientBody>(res.status, res.body, "cliente");
}

export async function crearServicio(
  app: Application,
  adminToken: string,
  overrides: Partial<{
    name: string;
    description: string | null;
    price: number;
    category: string | null;
    status: "ACTIVE" | "INACTIVE";
  }> = {},
): Promise<ServiceBody> {
  const n = siguienteId();
  const res = await request(app)
    .post("/api/services")
    .set(authHeaders(adminToken))
    .send({
      name: `Servicio ${n}`,
      description: "Servicio adicional de prueba",
      price: 25000,
      category: "alimentos",
      status: "ACTIVE",
      ...overrides,
    });

  return asegurarCreacion<ServiceBody>(res.status, res.body, "servicio");
}

export async function crearReserva(
  app: Application,
  token: string,
  overrides: Partial<{
    client_id: number;
    room_id: number;
    start_date: string;
    end_date: string;
    number_of_guests: number;
    status: "PENDING" | "CONFIRMED";
    notes: string | null;
    hotel_id: number;
  }> = {},
): Promise<ReservationBody> {
  const hotelOpts = overrides.hotel_id ? { hotel_id: overrides.hotel_id } : {};
  const clientId =
    overrides.client_id ?? (await crearCliente(app, token, hotelOpts)).id;
  const roomId =
    overrides.room_id ?? (await crearHabitacion(app, token, hotelOpts)).id;

  const res = await request(app)
    .post("/api/reservations")
    .set(authHeaders(token))
    .send({
      start_date: "2027-05-01",
      end_date: "2027-05-03",
      number_of_guests: 1,
      ...overrides,
      client_id: clientId,
      room_id: roomId,
    });

  return asegurarCreacion<ReservationBody>(res.status, res.body, "reserva");
}
