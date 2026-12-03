export interface SeasonI {
  id?: number;
  name: string;
  start_date: string | Date;
  end_date: string | Date;
  price_multiplier: number;
  hotel_id?: number;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface SeasonResponseI {
  id?: number;
  name: string;
  start_date: string | Date;
  end_date: string | Date;
  price_multiplier: number;
  hotel_id: number;
  status: 'ACTIVE' | 'INACTIVE';
}
