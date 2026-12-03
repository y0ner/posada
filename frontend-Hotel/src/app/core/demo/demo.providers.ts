import { EnvironmentProviders, Provider } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AlmacenDemo, limpiarSesionAuthEnStorage, obtenerAlmacenDemo } from './almacen';
import { REINICIO_DEMO, ReinicioDemo } from './demo.contrato';

export interface OpcionesProveedoresDemo {
  almacen?: AlmacenDemo;
  limpiarSesion?: () => void;
  recargarEnLogin?: () => void;
}

/** Construye la lista de proveedores del modo demo; queda vacía si `activo` es `false`. */
export function crearProveedoresDemo(
  activo: boolean,
  opciones: OpcionesProveedoresDemo = {},
): Array<Provider | EnvironmentProviders> {
  if (!activo) {
    return [];
  }

  return [
    {
      provide: REINICIO_DEMO,
      useFactory: (): ReinicioDemo => ({
        reiniciar(): void {
          const limpiar = opciones.limpiarSesion ?? (() => limpiarSesionAuthEnStorage());
          const almacen = opciones.almacen ?? obtenerAlmacenDemo();
          const recargar = opciones.recargarEnLogin ?? (() => window.location.assign('/login'));
          limpiar();
          almacen.reiniciar();
          recargar();
        },
      }),
    },
  ];
}

/**
 * Proveedores del modo demo. `app.config.ts` los incluye siempre; cuando
 * `environment.demo` es `false` esta lista queda vacía.
 */
export const proveedoresDemo: Array<Provider | EnvironmentProviders> = crearProveedoresDemo(
  environment.demo,
);
