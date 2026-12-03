import { ServiceResponseI } from './Service';

export interface ReservationServiceI {
  id?: number;
  quantity: number;
  unit_price?: number;
  reservation_id: number;
  service_id: number;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface ReservationServiceResponseI {
  id: number;
  quantity: number;
  unit_price: number;
  reservation_id: number;
  service_id: number;
  service?: ServiceResponseI;
}
