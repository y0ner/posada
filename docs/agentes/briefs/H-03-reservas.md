# Brief H-03 · Reservas, check-in/out, servicios y pagos

- **Rama:** `feat/reservas` · **Worktree:** `worktrees/posada-feat-reservas`
- **Lee primero:** `AGENTS.md` y `docs/api.md`, sobre todo la sección **Reservas** completa (precio por noche, disponibilidad, rutas, servicios y pagos).
- **Objetivo:** que el flujo reserva → check-in → servicios → pago → check-out sea correcto y no permita dobles reservas ni cobros equivocados.

## Contexto (por qué): fallos reales del código actual

- `src/controllers/Reservation.Controller.ts` (líneas ~15, 60, 97, 146) filtra por `'CHECKED-IN'` y `'CHECKED-OUT'` con guion, pero el ENUM usa `CHECKED_IN`/`CHECKED_OUT`; además `PAID` no bloquea la habitación. Resultado: **dobles reservas** de habitaciones ocupadas o pagadas. El solape usa `<=`/`>=` y no deja que el día de salida sea el de llegada de otro huésped.
- El total es `noches × tarifa × huéspedes` con un `rate_id` que manda el cliente, sin comprobar temporada ni tipo de habitación. La regla correcta está en `docs/api.md` (por habitación y por noche, según la temporada de cada noche).
- `updateReservation` recalcula el total y **borra lo que sumaron los servicios**.
- `src/controllers/ReservationService.Controller.ts` (líneas ~102 y 137) suma y resta con el precio **actual** del servicio, no con el del momento en que se agregó.
- `src/controllers/Payment.Controller.ts` marca la reserva `PAID` con cualquier monto (aunque sea parcial y sin validar), y el check-in después la pisa con `CHECKED_IN`.
- `Checkin`/`Checkout` permiten check-in de una reserva cancelada, dos check-in, check-out sin check-in; si falla el cambio de estado se traga el error y responde 201.
- El dinero se guarda como `FLOAT`. Errores con `error.message` llegan al cliente.
- Contratos: `src/http/errores.ts`, `src/http/validar.ts`, `src/http/sesion.ts` (`hotelActivo`, `puedeVerHotel`), y todas las rutas usan `authMiddleware` (conserva esa importación).
- Otro agente cambia **en paralelo** los modelos de catálogo (`Room`, `RoomType`, `Season`, `Rate`, `Service`, `Client`, `Hotel`): léelos pero **no los modifiques**. Convierte siempre sus montos con `Number(...)` (pasarán a `DECIMAL`) y trata `start_date`/`end_date` de `Season` como texto `YYYY-MM-DD`.

## Archivos permitidos

- `backend-Hotel/src/models/{Reservation,Checkin,Checkout,Payment,ReservationService}.ts`
- `backend-Hotel/src/models/associations.ts` (solo relaciones de estos modelos)
- `backend-Hotel/src/controllers/{Reservation,Checkin,Checkout,Payment,ReservationService}.Controller.ts`
- `backend-Hotel/src/routes/{Reservation,Checkin,Checkout,Payment,ReservationService}.Routes.ts`
- `backend-Hotel/src/domain/reservas.ts` (**nuevo**, funciones puras)
- `backend-Hotel/src/services/reservas.ts` (**nuevo**, acceso a datos)
- `backend-Hotel/tests/dominio/reservas.test.ts` (**nuevo**)

## Qué hacer

1. **Modelos:**
   - `Reservation`:
     - Estados `PENDING|CONFIRMED|CHECKED_IN|CHECKED_OUT|CANCELLED`.
     - `start_date`/`end_date` `DATEONLY`.
     - `room_amount DECIMAL(12,2)`.
     - `notes TEXT` nullable.
     - `rate_id` nullable.
     - Elimina `total_amount` de la base: es calculado.
   - `ReservationService`: añade `unit_price DECIMAL(12,2)`.
   - `Payment`: `amount DECIMAL(12,2)`, `method` ENUM `CASH|CARD|TRANSFER` y `currency` por defecto `COP`.
   - Todo `DECIMAL` con un `get()` que devuelva `number`.
2. **`src/domain/reservas.ts`** (sin Sequelize, solo datos planos):
   - `nochesEntre(inicio, fin)` → lista de fechas `YYYY-MM-DD`. Trabaja con fechas de calendario en UTC para no correrte un día por zona horaria.
   - `precioDeNoche(fecha, { basePrice, roomtypeId }, temporadas, tarifas)` → `{ date, amount, season_id, rate_id }`, según la regla de `docs/api.md`.
   - `cotizar(...)` → `{ nights, breakdown, room_amount }`.
   - `seSolapan(a, b)` con intervalos semiabiertos.
   - `calcularMontos(room_amount, items, pagos)` → `{ services_amount, total_amount, paid_amount, balance, payment_status }`.
   - `puedeTransicionar(desde, hacia)`.
   - Redondeo a 2 decimales en un solo lugar.
3. **`src/services/reservas.ts`:**
   - `cotizarReserva({ roomId, startDate, endDate, guests, excludeId })` carga habitación, tipo, temporadas y tarifas activas del hotel y devuelve la respuesta de `quote`.
   - `habitacionesDisponibles(...)`.
   - `serializarReserva(reserva)`, que añade los campos calculados.
4. **Controladores y rutas** exactamente como en `docs/api.md`:
   - `/api/reservations` (lista con filtros, detalle, `quote`, `availability`, crear, editar, `confirm`, `cancel`, `check-in`, `check-out`).
   - `/api/reservations/:id/services`, `/api/payments` (+ `void`), `/api/checkins`, `/api/checkouts`.
   - Registra `quote` y `availability` **antes** de `/:id`.
   - Quita las rutas viejas (`/logic`, `/api/Checkins` POST, `/cancel` de pagos).
   - Valida con `validar(...)`: fechas válidas, `end_date > start_date`, huéspedes ≥ 1 y ≤ capacidad, `amount > 0`.
   - Filtra por `hotelActivo(req)` y responde 404 si la reserva es de otro hotel (`puedeVerHotel`).
   - Check-in, check-out, crear pago y crear o editar reserva corren **en una transacción** (`sequelize.transaction`).
   - Errores de negocio con `conflicto(...)`, sin `try/catch` que responda 500 a mano.
5. **Pruebas** (`tests/dominio/reservas.test.ts`):
   - Noches entre fechas, cruzando fin de mes y año.
   - Precio con temporada y tarifa, con temporada sin tarifa (multiplicador) y sin temporada (base).
   - Estancia que cruza dos temporadas.
   - Solape con salida = llegada (no choca) y con un día en común (choca).
   - Saldo y `payment_status` con pagos parciales, completos y anulados.
   - Transiciones válidas e inválidas.

## Criterios de aceptación

- [ ] `npx tsc --noEmit` sin errores.
- [ ] `npx vitest run tests/dominio/reservas.test.ts` en verde (pruebas puras: puedes correrlas).
- [ ] `grep -rn "CHECKED-\|'PAID'\|\"PAID\"\|FLOAT\|error.message\|number_of_guests \* \|\* number_of_guests" backend-Hotel/src/{models,controllers,services,domain}` no devuelve nada en tus archivos.
- [ ] Cada ruta de la sección Reservas de `docs/api.md` existe con ese método y ese camino.

**Verificación permitida:** `npx tsc --noEmit` y `npx vitest run tests/dominio/reservas.test.ts` dentro de `backend-Hotel/`.

## Qué se probará en el entorno real (lo hace el humano)

Crear una reserva que cruce dos temporadas y ver el desglose; intentar reservar la misma habitación en fechas que se cruzan; agregar un servicio, pagar la mitad, intentar el check-out (debe negarse), pagar el resto y hacer el check-out.
