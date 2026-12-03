import { RoomTypeResponseI } from './RoomType';

export interface RoomI {
  id?: number;
  number: string | number;
  floor: string | number;
  capacity: number;
  description: string;
  base_price: number;
  available: boolean;
  roomtype_id: number;
  hotel_id?: number;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface RoomResponseI {
  id?: number;
  number: string | number;
  floor: string | number;
  capacity: number;
  description: string;
  base_price: number;
  available: boolean;
  hotel_id: number;
  roomtype_id: number;
  status: 'ACTIVE' | 'INACTIVE';
  roomtype?: RoomTypeResponseI;
}
