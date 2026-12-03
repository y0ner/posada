export interface CheckinI {
  id?: number;
  time?: string | Date;
  observation?: string;
  reservation_id?: number;
}

export interface CheckinResponseI {
  id: number;
  time: string | Date;
  observation: string | null;
  reservation_id: number;
}
