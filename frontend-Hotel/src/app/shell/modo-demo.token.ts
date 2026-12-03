import { InjectionToken } from '@angular/core';
import { environment } from '../../environments/environment';

/**
 * Bandera inyectable de modo demo basada en `environment.demo`.
 * Facilita las pruebas unitarias de la carcasa y el acceso en ambos modos.
 */
export const MODO_DEMO = new InjectionToken<boolean>('MODO_DEMO', {
  providedIn: 'root',
  factory: () => environment.demo
});
