import type { EnvironmentProviders, Provider } from '@angular/core';
import { environment } from '../../../environments/environment';
import type { AlmacenDemo } from './almacen';
import { REINICIO_DEMO, type ReinicioDemo } from './demo.contrato';

export interface OpcionesProveedoresDemo {
  almacen?: AlmacenDemo;
  limpiarSesion?: () => void;
  recargarEnLogin?: () => void;
}

/** Resuelve la URL de inicio de sesión respetando el `<base href>` del documento. */
export function resolverUrlLogin(baseUri: string = document.baseURI): string {
  return new URL('login', baseUri).href;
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
          const recargar =
            opciones.recargarEnLogin ?? (() => window.location.assign(resolverUrlLogin()));
          if (opciones.almacen && opciones.limpiarSesion) {
            opciones.limpiarSesion();
            opciones.almacen.reiniciar();
            recargar();
            return;
          }

          void import('./almacen').then(({ limpiarSesionAuthEnStorage, obtenerAlmacenDemo }) => {
            const limpiar = opciones.limpiarSesion ?? (() => limpiarSesionAuthEnStorage());
            const almacen = opciones.almacen ?? obtenerAlmacenDemo();
            limpiar();
            almacen.reiniciar();
            recargar();
          });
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
