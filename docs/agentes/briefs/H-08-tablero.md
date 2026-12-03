# Brief H-08 · Tablero del día (`GET /api/dashboard`)

- **Rama:** `feat/tablero` · **Worktree:** `worktrees/posada-feat-tablero`
- **Lee primero:** `AGENTS.md` y `docs/api.md`, sobre todo **Tablero (Hoy)** (al final) y **Reservas**.
- **Objetivo:** una sola llamada que responda lo que recepción mira primero: quién llega, quién sale, quién está en casa, cuántas habitaciones hay ocupadas, cómo van los ingresos y qué salidas tienen saldo.

## Contexto (por qué)

- La pantalla "Hoy" del rediseño se arma con esta respuesta; hoy no existe y el frontend tendría que hacer muchas llamadas y repetir reglas.
- Reglas de dinero y estados ya escritas: `src/domain/reservas.ts` (`calcularMontos`, `nochesEntre`, `ESTADOS_QUE_OCUPAN`) y `src/services/reservas.ts` (`serializarReserva`, carga de montos). **Reutilízalas**; no repitas cálculos.
- Contratos: `src/http/errores.ts`, `src/http/validar.ts`, `src/http/sesion.ts` (`hotelActivo`). Permisos en `src/auth/permisos.ts` (tabla `PERMISOS`). Rutas registradas en `src/routes/index.ts`. Todas las rutas usan `authMiddleware`.
- Otro agente escribe en paralelo las pruebas HTTP del resto (`tests/http/*`, salvo la tuya).

## Archivos permitidos

- `backend-Hotel/src/domain/tablero.ts` (**nuevo**, funciones puras)
- `backend-Hotel/src/services/tablero.ts` (**nuevo**)
- `backend-Hotel/src/controllers/Dashboard.Controller.ts`, `backend-Hotel/src/routes/Dashboard.Routes.ts` (**nuevos**)
- `backend-Hotel/src/routes/index.ts` (**solo** añadir la entrada del tablero)
- `backend-Hotel/src/auth/permisos.ts` (**solo** añadir `"GET /api/dashboard": ["admin", "recepcion"]`)
- `backend-Hotel/tests/dominio/tablero.test.ts`, `backend-Hotel/tests/http/dashboard.test.ts` (**nuevos**)

## Qué hacer

1. **`src/domain/tablero.ts`** (sin Sequelize): `clasificarDia(fecha, reservas)` → `{ arrivals, departures, in_house }`; `habitacionesOcupadas(fecha, reservas)`; `ingresosPorMes(pagos, fecha)` → `{ month, previous_month, by_method }`; `proximosDias(fecha, reservas, 7)`; `alertas(fecha, salidas)` (salidas del día con `balance > 0`). Exactamente las reglas del contrato.
2. **`src/services/tablero.ts`:** `tableroDelDia(hotelId, fecha)` carga solo lo necesario (reservas que se cruzan con `[fecha, fecha + 8 días)`, habitaciones del hotel, pagos `ACTIVE` del mes y del anterior) y arma la respuesta. Montos como `number`.
3. **Controlador y ruta:** `GET /api/dashboard?date=YYYY-MM-DD[&hotel_id]`; valida `date` con zod (400 con `fields` si es inválida); por defecto hoy (`YYYY-MM-DD` local del servidor); hotel con `hotelActivo(req)`.
4. **Pruebas:**
   - Dominio: llegada, salida y en casa en la frontera de fechas; una `CANCELLED` no cuenta; `PENDING` que llega hoy sí es llegada pero no ocupa; ingresos solo de pagos `ACTIVE` del mes; alerta solo con saldo > 0.
   - HTTP (con `prepararApp` y `crearUsuarioConToken` de `tests/helpers`): admin y recepción 200; sin token 401; recepción de otro hotel no ve datos ajenos; `date` inválida 400; la forma de la respuesta coincide con el contrato.

## Criterios de aceptación

- [ ] `npx tsc --noEmit` sin errores.
- [ ] `npx vitest run` en verde.
- [ ] La respuesta tiene exactamente las claves del contrato.

**Verificación permitida:** `npx tsc --noEmit` y `npx vitest run` dentro de `backend-Hotel/`.

## Qué se probará en el entorno real (lo hace el humano)

Con la semilla de la demo, `GET /api/dashboard?date=2026-12-04` debe dar 18 de 24 ocupadas, 6 llegadas, 4 salidas y la alerta de la habitación 304.
