import { EnvironmentProviders, Provider } from '@angular/core';

/**
 * Proveedores del modo demo. `app.config.ts` los incluye siempre; cuando
 * `environment.demo` es `false` esta lista debe quedar vacía.
 * El agente del modo demo (H-09) la completa (p. ej. `REINICIO_DEMO`).
 */
export const proveedoresDemo: Array<Provider | EnvironmentProviders> = [];
