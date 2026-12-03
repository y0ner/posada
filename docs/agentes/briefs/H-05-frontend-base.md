# Brief H-05 · Base del frontend: entornos, interceptor, sesión y carga diferida

- **Rama:** `feat/frontend-base` · **Worktree:** `worktrees/posada-feat-frontend-base`
- **Lee primero:** `AGENTS.md` y `docs/api.md` completo (es la API nueva a la que debe hablar el frontend).
- **Objetivo:** que el frontend compile en producción, hable con la API nueva desde un solo lugar y mantenga la sesión con renovación de tokens. El rediseño visual llega después: **no cambies estilos ni maquetación**.

## Contexto (por qué)

- `npx ng build` (producción) **falla**: el paquete inicial pesa 1,67 MB, sobre el límite de 1 MB de `angular.json`, porque `src/app/app.routes.ts` importa de entrada todos los componentes.
- Los 14 servicios de `src/app/services/` tienen `http://localhost:4000/api/...` fijo y arman los encabezados a mano (`getHeaders()`); hay `console.log` en servicios y componentes.
- `src/app/services/auth.service.ts` guarda un solo token que vence a los 10 min sin renovación; existe registro público (`components/auth/register`), que la API nueva **ya no tiene**.
- El backend cambia de rutas y formas en paralelo según `docs/api.md`:
  - rutas en minúsculas (`/api/room-types`, `/api/reservations/:id/check-in`, etc.);
  - estados de reserva sin `PAID` (el pago es `payment_status` calculado, con `balance`);
  - `quote` y `availability` para precios;
  - login que devuelve `{ user, accessToken, refreshToken }`;
  - errores `{ error, fields? }`.
- `PrimeNG 20` y `Tailwind 4` ya están; no agregues dependencias.

## Archivos permitidos

- `frontend-Hotel/angular.json` (solo `fileReplacements` y la configuración `demo`)
- `frontend-Hotel/src/environments/environment.ts`, `environment.production.ts` y `environment.demo.ts` (**nuevos**)
- `frontend-Hotel/src/app/app.config.ts`, `src/app/app.routes.ts`
- `frontend-Hotel/src/app/core/**` (**nuevo**)
- `frontend-Hotel/src/app/services/*`, `src/app/models/*` y `src/app/guards/*`
- `frontend-Hotel/src/app/components/**`: **solo** los cambios mínimos para que compilen y funcionen con los servicios y modelos nuevos, y borrar `components/auth/register/`. Nada de estilos ni maquetación.

## Qué hacer

1. **Entornos:**
   - `environment.ts`: `{ production: false, demo: false, apiUrl: 'http://localhost:4000/api' }`.
   - `environment.production.ts`: `{ production: true, demo: false, apiUrl: '/api' }`.
   - `environment.demo.ts`: `{ production: true, demo: true, apiUrl: '/api' }`.
   - En `angular.json`, `fileReplacements` para `production` y una configuración `demo` (build y serve) que use `environment.demo.ts`.
2. **`src/app/core/http/auth.interceptor.ts`** (interceptor funcional):
   - Añade `Authorization: Bearer <accessToken>` a las peticiones a `environment.apiUrl`, salvo `auth/login` y `auth/refresh`.
   - Ante un 401 intenta **una** renovación con `auth/refresh`, compartida entre peticiones simultáneas, y reintenta.
   - Si la renovación falla, cierra la sesión y navega a `/login`.
3. **`app.config.ts`:** `provideHttpClient(withInterceptors([authInterceptor]))`. La oleada 2 añadirá ahí el interceptor del modo demo: deja la lista de interceptores en una constante exportada de `core/http/interceptores.ts`.
4. **`auth.service.ts`:**
   - Guarda `accessToken`, `refreshToken` y `user` (con `roles`).
   - `isLoggedIn()` mira si el access token sigue vigente (decodifica `exp` sin librerías) o si hay refresh token.
   - Expone `refresh()`, `logout()` (llama a `auth/logout` y limpia aunque falle la red), `hasRole(rol)` y `currentUser$`.
   - Quita `register()`.
5. **`app.routes.ts`:** todas las rutas con `loadComponent: () => import(...).then(m => m.X)`. Conserva los caminos actuales (el rediseño los cambiará). Quita `register`.
6. **Servicios:**
   - Todos usan `${environment.apiUrl}` y las rutas exactas de `docs/api.md`, sin `getHeaders()` ni `console.log`.
   - El hotel activo de `hotel-context.service.ts` va como `?hotel_id=` en las listas cuando el usuario es admin.
   - `Reservation.service` expone `quote()`, `availability()`, `confirm()`, `cancel()`, `checkIn()` y `checkOut()`; `Payment.service` expone `void()`; `ReservationService.service` usa `/reservations/:id/services`.
   - Quita `Season.service.findSeasonByDateRange`.
7. **Modelos:** reflejan `docs/api.md` (estados de reserva, campos calculados, `unit_price`, métodos de pago y respuesta de login).
8. **Componentes (mínimo indispensable):**
   - Donde se usaba `'PAID'`, usa `payment_status`/`balance`.
   - La creación de reservas muestra el precio con `quote()` en vez de elegir temporada y tarifa a mano.
   - Check-in y check-out llaman a los métodos nuevos de la reserva.
   - Quita todos los `console.log`.

## Criterios de aceptación

- [ ] `npx tsc -p tsconfig.app.json --noEmit` sin errores.
- [ ] `grep -rn "localhost:4000" frontend-Hotel/src/app` no devuelve nada (solo `environment.ts` la tiene).
- [ ] `grep -rn "console.log\|getHeaders\|'PAID'\|register" frontend-Hotel/src/app` no devuelve nada.
- [ ] `grep -c "loadComponent" frontend-Hotel/src/app/app.routes.ts` es igual al número de rutas con componente.

**Verificación permitida:** `npx tsc -p tsconfig.app.json --noEmit` dentro de `frontend-Hotel/`. **No** corras `ng build`, `ng serve` ni `ng test`: los corre el jefe.

## Qué se probará en el entorno real (lo hace el humano)

Iniciar sesión, dejar la app abierta más de 15 min y seguir trabajando sin que pida entrar de nuevo; crear una reserva y ver el precio calculado; hacer check-in y check-out.
