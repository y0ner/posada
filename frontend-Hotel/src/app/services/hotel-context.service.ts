import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * Servicio para manejar el contexto del hotel actual en la aplicación.
 * Cuando el usuario es administrador, añade ?hotel_id= en las consultas de listado.
 */
@Injectable({
  providedIn: 'root'
})
export class HotelContextService {
  constructor(private authService: AuthService) {}

  /**
   * Obtiene el ID del hotel actual del usuario autenticado.
   */
  getCurrentHotelId(): number | null {
    return this.authService.getCurrentHotel();
  }

  /**
   * Establece el hotel activo en el contexto actual.
   */
  setCurrentHotelId(hotelId: number): void {
    this.authService.setCurrentHotel(hotelId);
  }

  /**
   * Observable del hotel actual.
   */
  getCurrentHotel$(): Observable<number | null> {
    return this.authService.currentHotel$;
  }

  /**
   * Valida que exista un hotel activo.
   */
  hasActiveHotel(): boolean {
    return this.getCurrentHotelId() !== null;
  }

  /**
   * Devuelve HttpParams con hotel_id cuando el usuario tiene rol admin.
   */
  getHotelQueryParams(hotelId?: number): HttpParams {
    return this.appendHotelParam(new HttpParams(), hotelId);
  }

  /**
   * Agrega el parámetro hotel_id a unos HttpParams existentes solo si el usuario es admin.
   */
  appendHotelParam(params: HttpParams, hotelId?: number): HttpParams {
    if (this.authService.hasRole('admin')) {
      const targetHotelId = hotelId ?? this.getCurrentHotelId();
      if (targetHotelId !== null && targetHotelId !== undefined) {
        return params.set('hotel_id', targetHotelId.toString());
      }
    }
    return params;
  }
}
