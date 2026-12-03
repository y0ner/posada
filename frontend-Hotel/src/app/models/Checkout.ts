export interface CheckoutI {
  id?: number;
  time?: string | Date;
  observation?: string;
  reservation_id?: number;
}

export interface CheckoutResponseI {
  id: number;
  time: string | Date;
  observation: string | null;
  reservation_id: number;
}
