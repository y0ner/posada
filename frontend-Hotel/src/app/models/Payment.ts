export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER';

export interface PaymentI {
  id?: number;
  reservation_id: number;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  payment_date?: string | Date;
}

export interface PaymentResponseI {
  id: number;
  reservation_id: number;
  amount: number;
  method: PaymentMethod;
  currency?: string;
  payment_date: string | Date;
  reference?: string | null;
  status: 'ACTIVE' | 'CANCELLED';
}
