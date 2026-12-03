# Brief H-09 · Modo demo en el navegador (API simulada con `localStorage`)

- **Rama:** `feat/modo-demo` · **Worktree:** `worktrees/posada-feat-modo-demo`
- **Lee primero:** `AGENTS.md`, `docs/api.md` **completo** (cada ruta, regla y código de error, el tablero y el formato de `semilla.json`), y las reglas del backend en `backend-Hotel/src/domain/reservas.ts`, `backend-Hotel/src/domain/catalogo.ts`, `backend-Hotel/src/auth/permisos.ts` y `backend-Hotel/src/services/reservas.ts`.
- **Objetivo:** que la demo pública (Vercel, sin backend) funcione entera en el navegador: un interceptor responde cada llamada de `docs/api.md` con datos ficticios guardados en `localStorage`, con las mismas reglas y errores que el servidor real.

## Contexto (por qué)

- La demo es como demo.immich.app: entras con credenciales visibles, todo funciona y es ficticio. No hay base de datos en la nube ni Supabase.
- `environment.demo.ts` ya existe (`demo: true`) y `angular.json` tiene la configuración `demo`.
- El frontend llama a la API con `${environment.apiUrl}` y el interceptor `core/http/auth.interceptor.ts` pone el token. La lista de interceptores está en `core/http/interceptores.ts`.
- Contrato con la carcasa (otro agente la construye en paralelo): `core/demo/demo.contrato.ts` (`REINICIO_DEMO`, `CREDENCIALES_DEMO`) y `core/demo/demo.providers.ts` (`proveedoresDemo`). **No cambies `demo.contrato.ts`.** `app.config.ts` ya incluye `proveedoresDemo`.
- `src/app/demo/semilla.json` lo genera otro agente desde el backend (hoy hay una versión con tablas vacías). Tu código lee ese archivo; **no lo edites**. Para tus pruebas usa una semilla pequeña propia.

## Archivos permitidos

- `frontend-Hotel/src/app/core/demo/**` (salvo `demo.contrato.ts`)
- `frontend-Hotel/src/app/core/http/interceptores.ts` (solo añadir el interceptor demo)

## Qué hacer

1. **Almacén** (`core/demo/almacen.ts`): carga `semilla.json` la primera vez, **desplaza todas las fechas** (`YYYY-MM-DD` e ISO) los días que separan `reference_date` de hoy, y guarda en `localStorage` (`posada-demo-v1`) con ids autoincrementales por tabla. `reiniciar()` borra y vuelve a cargar. Si `localStorage` falla o los datos están corruptos, recarga la semilla.
2. **Dominio** (`core/demo/dominio/`): porta del backend, con los mismos nombres y la misma lógica, `nochesEntre`, `precioDeNoche`, `cotizar`, `seSolapan`, `calcularMontos`, `puedeTransicionar`, `redondear`, `temporadasSeSolapan` y la tabla `PERMISOS` con `puedeAcceder`. Funciones puras, sin Angular.
3. **Rutas simuladas** (`core/demo/rutas/*.ts`, una por módulo): cada ruta y cada filtro de `docs/api.md`, con las respuestas exactas del contrato (campos calculados, `include` de `roomtype`, `season`, `client`, `room`…):
   - auth: `login` con las credenciales de la semilla (respuesta `{ user, accessToken, refreshToken }`; tokens con forma JWT y `exp` de 15 min y 7 días para que `auth.service` funcione igual), `refresh`, `logout`, `me`; `users` y `roles`.
   - catálogo completo con sus 409; reservas con `quote`, `availability`, crear, editar, `confirm`, `cancel`, `check-in`, `check-out` y sus 409; servicios de la reserva; pagos y `void`; `checkins` y `checkouts`; `GET /api/dashboard` con las reglas de la sección Tablero.
   - Permisos: 401 sin token válido y 403 según `PERMISOS`, como el servidor.
   - Errores como `HttpErrorResponse` con cuerpo `{ error, fields? }`; validación equivalente a la del servidor (campos requeridos, rangos, fechas).
   - Respuestas asíncronas con una demora corta (120–250 ms) para que se vean los estados de carga.
4. **Interceptor** (`core/demo/demo.interceptor.ts`): si `environment.demo`, atiende las peticiones a `environment.apiUrl` con el enrutador simulado y no deja salir ninguna a la red. En `interceptores.ts` va **después** de `authInterceptor`, para que reciba el `Authorization` que este pone.
5. **`demo.providers.ts`:** con `environment.demo`, provee `REINICIO_DEMO` (reinicia el almacén y recarga la página en `/login`); si no, la lista queda vacía.
6. **Pruebas** (`core/demo/**/*.spec.ts`, Jasmine, sin `TestBed` donde no haga falta), con una semilla mínima propia (`core/demo/pruebas/semilla-mini.ts`): desplazamiento de fechas; cotización en dos temporadas; doble reserva 409 y salida = llegada permitida; pago mayor que el saldo 409; check-out con saldo 409; `void` sube el saldo; temporadas solapadas 409; recepción no puede `POST /api/hotels` (403); tablero del día (llegadas, salidas, en casa, alerta); reiniciar devuelve los datos iniciales.

## Criterios de aceptación

- [ ] `npx tsc -p tsconfig.app.json --noEmit` y `npx tsc -p tsconfig.spec.json --noEmit` sin errores.
- [ ] Cada ruta de `docs/api.md` tiene su manejador (lista en `core/demo/README.md`, ruta por ruta).
- [ ] Con `environment.demo = false` el interceptor no hace nada y `proveedoresDemo` queda vacío.

**Verificación permitida:** `npx tsc -p tsconfig.app.json --noEmit` y `npx tsc -p tsconfig.spec.json --noEmit` dentro de `frontend-Hotel/`. **No** corras `ng build`, `ng serve` ni `ng test` (el jefe los corre en secuencia).

## Qué se probará en el entorno real (lo hace el humano)

Abrir la demo, entrar como recepción, crear una reserva que cruce dos temporadas, hacer check-in, cobrar y hacer check-out; recargar la página (los cambios siguen); pulsar "Reiniciar demo" (vuelven los datos iniciales).
