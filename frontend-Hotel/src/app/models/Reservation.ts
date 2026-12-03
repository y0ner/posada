import { CheckinResponseI } from './Checkin';
import { CheckoutResponseI } from './Checkout';
import { ClientResponseI } from './Client';
import { PaymentResponseI } from './Payment';
import { ReservationServiceResponseI } from './ReservationService';
import { RoomResponseI } from './Room';

export type ReservationStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'CANCELLED';

export type PaymentStatus = "UNPAID" | "PARTIAL" | "PAID";

export interface ReservationI {
  id?: number;
  client_id: number;
  room_id: number;
  start_date: string | Date;
  end_date: string | Date;
  number_of_guests: number;
  status?: 'PENDING' | 'CONFIRMED';
  notes?: string;
}

export interface ReservationUpdateI {
  client_id?: number;
  room_id?: number;
  start_date?: string | Date;
  end_date?: string | Date;
  number_of_guests?: number;
  notes?: string;
}

export interface ReservationQuoteConflictI {
  id: number;
  start_date: string;
  end_date: string;
  status: ReservationStatus;
}

export interface ReservationQuoteBreakdownI {
  date: string;
  amount: number;
  season_id: number | null;
  rate_id: number | null;
}

export interface ReservationQuoteResponseI {
  available: boolean;
  conflicts: ReservationQuoteConflictI[];
  nights: number;
  breakdown: ReservationQuoteBreakdownI[];
  room_amount: number;
  currency: string;
}

export interface ReservationAvailabilityItemI {
  room: RoomResponseI;
  nights: number;
  room_amount: number;
}

export interface ReservationResponseI {
  id: number;
  reservation_date: string | Date;
  start_date: string | Date;
  end_date: string | Date;
  number_of_guests: number;
  client_id: number;
  room_id: number;
  rate_id: number | null;
  hotel_id: number;
  status: ReservationStatus;
  notes?: string | null;
  nights: number;
  room_amount: number;
  services_amount: number;
  total_amount: number;
  paid_amount: number;
  balance: number;
  payment_status: PaymentStatus;
  client?: ClientResponseI;
  room?: RoomResponseI;
  services?: ReservationServiceResponseI[];
  payments?: PaymentResponseI[];
  checkin?: CheckinResponseI | null;
  checkout?: CheckoutResponseI | null;
}
