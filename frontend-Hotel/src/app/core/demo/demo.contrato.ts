import { InjectionToken } from '@angular/core';

/**
 * Contrato entre la carcasa (shell) y el modo demo. Lo escribe el agente jefe:
 * no lo cambies sin avisar en el PR.
 */

/** Acción "Reiniciar demo": borra los datos del navegador y vuelve a cargar la semilla. */
export interface ReinicioDemo {
  reiniciar(): void;
}

/** Solo existe cuando `environment.demo` es `true` (lo provee `proveedoresDemo`). */
export const REINICIO_DEMO = new InjectionToken<ReinicioDemo>('REINICIO_DEMO');

/** Credenciales visibles en el login de la demo (iguales a `credentials` de `semilla.json`). */
export const CREDENCIALES_DEMO = [
  { email: 'admin@posada.demo', password: 'demo-admin', rol: 'admin', etiqueta: 'Administración' },
  { email: 'recepcion@posada.demo', password: 'demo-recepcion', rol: 'recepcion', etiqueta: 'Recepción' },
] as const;
