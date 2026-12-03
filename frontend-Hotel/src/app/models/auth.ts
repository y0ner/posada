export interface LoginI {
  email: string;
  password: string;
}

export interface HotelDataI {
  id: number;
  name: string;
}

export interface UserI {
  id: number;
  username: string;
  email: string;
  hotel_id: number;
  roles: string[];
  status: 'ACTIVE' | 'INACTIVE';
  hotel?: HotelDataI;
}

export interface LoginResponseI {
  user: UserI;
  accessToken: string;
  refreshToken: string;
}

export interface RefreshResponseI {
  accessToken: string;
  refreshToken: string;
}
