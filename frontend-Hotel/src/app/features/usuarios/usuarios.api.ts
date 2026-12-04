import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type EstadoUsuario = 'ACTIVE' | 'INACTIVE';

export interface HotelResumenUsuario {
  id: number;
  name: string;
}

export interface UsuarioItem {
  id: number;
  username: string;
  email: string;
  hotel_id: number;
  roles: string[];
  status: EstadoUsuario;
  hotel?: HotelResumenUsuario | null;
}

export interface RolItem {
  id: number;
  name: string;
  is_active: EstadoUsuario;
}

export interface CrearUsuarioDto {
  username: string;
  email: string;
  password: string;
  hotel_id: number;
  roles: string[];
  status?: EstadoUsuario;
}

export interface ActualizarUsuarioDto {
  username?: string;
  email?: string;
  password?: string;
  hotel_id?: number;
  roles?: string[];
  status?: EstadoUsuario;
}

export interface FiltrosUsuarios {
  status?: EstadoUsuario;
  hotel_id?: number;
}

/**
 * Cliente HTTP local para la gestión administrativa de cuentas y roles.
 */
@Injectable({
  providedIn: 'root'
})
export class UsuariosApi {
  private readonly http = inject(HttpClient);
  private readonly usersUrl = `${environment.apiUrl}/users`;
  private readonly rolesUrl = `${environment.apiUrl}/roles`;

  listUsers(filtros?: FiltrosUsuarios): Observable<UsuarioItem[]> {
    let params = new HttpParams();
    if (filtros?.status) {
      params = params.set('status', filtros.status);
    }
    if (filtros?.hotel_id !== undefined && filtros.hotel_id > 0) {
      params = params.set('hotel_id', String(filtros.hotel_id));
    }
    return this.http.get<UsuarioItem[]>(this.usersUrl, { params });
  }

  getUserById(id: number): Observable<UsuarioItem> {
    return this.http.get<UsuarioItem>(`${this.usersUrl}/${id}`);
  }

  createUser(payload: CrearUsuarioDto): Observable<UsuarioItem> {
    return this.http.post<UsuarioItem>(this.usersUrl, payload);
  }

  updateUser(id: number, payload: ActualizarUsuarioDto): Observable<UsuarioItem> {
    return this.http.patch<UsuarioItem>(`${this.usersUrl}/${id}`, payload);
  }

  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.usersUrl}/${id}`);
  }

  listRoles(status?: EstadoUsuario): Observable<RolItem[]> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<RolItem[]>(this.rolesUrl, { params });
  }
}
