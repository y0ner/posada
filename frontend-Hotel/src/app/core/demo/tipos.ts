export type CatalogStatus = 'ACTIVE' | 'INACTIVE';
export type PaymentRecordStatus = 'ACTIVE' | 'CANCELLED';
export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER';
export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';
export type ReservationStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'CANCELLED';

export interface DemoCredencial {
  email: string;
  password: string;
  role: string;
}

export interface DemoHotelRow {
  id: number;
  name: string;
  address: string;
  city: string;
  country: string;
  phone: string | null;
  stars: number | null;
  status: CatalogStatus;
}

export interface DemoRoomTypeRow {
  id: number;
  name: string;
  description: string | null;
  max_people: number;
  includes_breakfast: boolean;
  status: CatalogStatus;
}

export interface DemoRoomRow {
  id: number;
  number: number;
  floor: number;
  capacity: number;
  description: string | null;
  base_price: number;
  available: boolean;
  roomtype_id: number;
  hotel_id: number;
  status: CatalogStatus;
}

export interface DemoSeasonRow {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  price_multiplier: number;
  hotel_id: number;
  status: CatalogStatus;
}

export interface DemoRateRow {
  id: number;
  amount: number;
  currency: string;
  description: string | null;
  refundable: boolean;
  season_id: number;
  roomtype_id: number;
  status: CatalogStatus;
}

export interface DemoServiceRow {
  id: number;
  name: string;
  description: string | null;
  price: number;
  category: string | null;
  status: CatalogStatus;
}

export interface DemoClientRow {
  id: number;
  first_name: string;
  last_name: string;
  document: string;
  phone: string | null;
  email: string | null;
  nationality: string | null;
  hotel_id: number;
  status: CatalogStatus;
}

export interface DemoUserRow {
  id: number;
  username: string;
  email: string;
  hotel_id: number;
  roles: string[];
  status: CatalogStatus;
  avatar?: string | null;
}

export interface DemoRoleRow {
  id: number;
  name: string;
  is_active: CatalogStatus;
}

export interface DemoReservationRow {
  id: number;
  reservation_date: string | null;
  start_date: string;
  end_date: string;
  checkin_date: string | null;
  checkout_date: string | null;
  number_of_guests: number;
  room_amount: number;
  notes: string | null;
  client_id: number;
  room_id: number;
  rate_id: number | null;
  hotel_id: number;
  status: ReservationStatus;
}

export interface DemoReservationServiceRow {
  id: number;
  quantity: number;
  unit_price: number;
  reservation_id: number;
  service_id: number;
  status: CatalogStatus;
}

export interface DemoPaymentRow {
  id: number;
  amount: number;
  method: PaymentMethod;
  currency: string;
  payment_date: string;
  reference: string | null;
  reservation_id: number;
  status: PaymentRecordStatus;
}

export interface DemoCheckinRow {
  id: number;
  time: string;
  observation: string | null;
  reservation_id: number;
}

export interface DemoCheckoutRow {
  id: number;
  time: string;
  observation: string | null;
  reservation_id: number;
}

export interface DemoRefreshTokenRow {
  token: string;
  user_id: number;
  is_valid: boolean;
  expires_at: string;
}

export interface DemoTablas {
  hotels: DemoHotelRow[];
  room_types: DemoRoomTypeRow[];
  rooms: DemoRoomRow[];
  seasons: DemoSeasonRow[];
  rates: DemoRateRow[];
  services: DemoServiceRow[];
  clients: DemoClientRow[];
  users: DemoUserRow[];
  reservations: DemoReservationRow[];
  reservation_services: DemoReservationServiceRow[];
  payments: DemoPaymentRow[];
  checkins: DemoCheckinRow[];
  checkouts: DemoCheckoutRow[];
}

export type NombreTablaDemo = keyof DemoTablas;

export interface SemillaDemo {
  version: number;
  reference_date: string;
  credentials: DemoCredencial[];
  tables: DemoTablas;
}

export interface EstadoDemo {
  version: number;
  reference_date: string;
  credentials: DemoCredencial[];
  roles: DemoRoleRow[];
  refresh_tokens: DemoRefreshTokenRow[];
  next_ids: Record<NombreTablaDemo, number>;
  tables: DemoTablas;
}

export interface UsuarioSesionDemo {
  id: number;
  hotel_id: number;
  roles: string[];
}

export interface PeticionDemo {
  method: string;
  path: string;
  query: Record<string, string>;
  body: unknown;
  headers: Record<string, string>;
}

export interface RespuestaDemo<T = unknown> {
  status: number;
  body: T;
}

export interface CuerpoErrorDemo {
  error: string;
  fields?: Record<string, string>;
}
