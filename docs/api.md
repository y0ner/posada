# API de Posada · contrato v1

Fuente de verdad del backend (`backend-Hotel/`), del frontend (`frontend-Hotel/`) y
del modo demo del navegador. Si el código y este documento no coinciden, se corrige
el código o se cambia este documento en el mismo PR, nunca en silencio.

## Convenciones

- Base: `/api`. Rutas en minúsculas, plural y kebab-case (`/api/room-types`).
- JSON en ambos sentidos. Fechas de estancia y de temporada: `YYYY-MM-DD`
  (`DATEONLY`). Marcas de tiempo: ISO 8601.
- Dinero: número con 2 decimales en la respuesta (en la base, `DECIMAL(12,2)`;
  los modelos lo convierten a `number` con un `get()`). Moneda por defecto: `COP`.
- Listas: arreglo JSON. Detalle: objeto. Crear: `201` con el objeto creado.
- Borrado lógico: `DELETE /api/<recurso>/:id` responde `204` y deja `status = 'INACTIVE'`.
  Los listados excluyen `INACTIVE` salvo `?status=INACTIVE`.
- Errores: `{ "error": "mensaje en español", "fields": { "campo": "mensaje" } }`
  (`fields` solo en validación). Códigos: `400` validación, `401` sin sesión o token
  inválido/vencido, `403` sin permiso, `404` no existe (o es de otro hotel), `409`
  regla de negocio, `429` demasiados intentos, `500` genérico **sin detalles internos**.
- Cuerpos JSON de más de 100 kB → `413`.
- Autenticación: `Authorization: Bearer <accessToken>` en todo salvo `POST /api/auth/login`,
  `POST /api/auth/refresh` y `GET /api/health`.
- Hotel activo (`src/http/sesion.ts`): los recursos con `hotel_id` se filtran por el
  hotel del usuario. El rol `admin` puede pedir otro con `?hotel_id=`. Al crear, el
  `hotel_id` sale de la sesión (el admin puede enviarlo en el cuerpo).

## Roles

| Rol | Puede |
| :--- | :--- |
| `admin` | Todo: hoteles, usuarios, catálogo, operación. |
| `recepcion` | Operación diaria de su hotel: clientes, reservas, check-in/out, pagos, servicios de la reserva. Lectura del catálogo (habitaciones, tipos, temporadas, tarifas, servicios). |

Los permisos viven en código (`backend-Hotel/src/auth/permisos.ts`), no en tablas.

## Salud

- `GET /api/health` → `200 { "status": "ok" }` (sin autenticación).

## Autenticación y usuarios

- `POST /api/auth/login` `{ email, password }` → `200 { user, accessToken, refreshToken }`.
  `401 "Credenciales inválidas"`. Máximo 10 intentos por IP cada 15 min (`429`).
- `POST /api/auth/refresh` `{ refreshToken }` → `200 { accessToken, refreshToken }`
  (rotación: el anterior queda revocado). `401` si es inválido, vencido o revocado.
- `POST /api/auth/logout` `{ refreshToken }` → `204` (lo revoca).
- `GET /api/auth/me` → `user`.
- `user` = `{ id, username, email, hotel_id, roles: string[], status, hotel: { id, name } }`.
  **Nunca** incluye `password`.
- Access token: 15 min. Refresh token: 7 días, guardado con hash en `refresh_tokens`.
- Usuarios (solo `admin`): `GET /api/users`, `GET /api/users/:id`,
  `POST /api/users` `{ username, email, password (mín. 8), hotel_id, roles }`,
  `PATCH /api/users/:id`, `DELETE /api/users/:id`. `GET /api/roles` lista los roles.
- No hay registro público.

## Catálogo

Todos aceptan `GET` lista, `GET /:id`, `POST`, `PATCH /:id` y `DELETE /:id` (lógico).
Escritura solo `admin`, salvo clientes (también `recepcion`).

| Recurso | Ruta | Campos | Filtros de la lista |
| :--- | :--- | :--- | :--- |
| Hotel | `/api/hotels` | `name, address, city, country, phone, stars (1–5), status` | — (recepción solo ve el suyo) |
| Tipo de habitación | `/api/room-types` | `name, description, max_people (≥1), includes_breakfast, status` | — |
| Habitación | `/api/rooms` | `number, floor, capacity (≥1), description, base_price (≥0), available, roomtype_id, hotel_id, status`; la respuesta incluye `roomtype` | `hotel_id`, `roomtype_id`, `status` |
| Temporada | `/api/seasons` | `name, start_date, end_date (≥ start_date, inclusivas), price_multiplier (>0), hotel_id, status` | `hotel_id`, `from`, `to` |
| Tarifa | `/api/rates` | `amount (≥0), currency, description, refundable, season_id, roomtype_id, status`; incluye `season` y `roomtype` | `hotel_id`, `season_id`, `roomtype_id` |
| Servicio | `/api/services` | `name, description, price (≥0), category, status` | `category` |
| Cliente | `/api/clients` | `first_name, last_name, document, phone, email, nationality, hotel_id, status` | `hotel_id`, `q` (nombre, documento o correo) |

Reglas:
- Número de habitación único por hotel (`409`).
- Temporadas activas de un mismo hotel no se solapan (`409`).
- Una sola tarifa activa por (`season_id`, `roomtype_id`) (`409`).
- Documento de cliente único por hotel (`409`).

## Reservas

Estados: `PENDING → CONFIRMED → CHECKED_IN → CHECKED_OUT`, y `CANCELLED` desde
`PENDING` o `CONFIRMED`. El pago **no** es un estado: se calcula.

Campos calculados que acompañan a cada reserva:
`nights`, `room_amount` (estancia), `services_amount`, `total_amount`
(= estancia + servicios), `paid_amount` (pagos `ACTIVE`), `balance`
(= total − pagado) y `payment_status` (`UNPAID` | `PARTIAL` | `PAID`).

### Precio de una noche (por habitación, no por huésped)

Para cada noche `d` desde `start_date` hasta el día anterior a `end_date`:
1. Temporada `ACTIVE` del hotel con `start_date ≤ d ≤ end_date` (si hubiera dos, la de inicio más reciente).
2. Con temporada: la tarifa `ACTIVE` de (`season_id`, `roomtype_id` de la habitación);
   si no existe, `base_price × price_multiplier`.
3. Sin temporada: `base_price` de la habitación.

`room_amount` es la suma, redondeada a 2 decimales.

### Disponibilidad

Una habitación está ocupada en [`start_date`, `end_date`) si otra reserva de esa
habitación en `PENDING`, `CONFIRMED` o `CHECKED_IN` cumple
`otra.start_date < end_date` y `otra.end_date > start_date` (el día de salida puede
ser el de llegada de otra). La habitación debe estar `ACTIVE`.
`number_of_guests` ≤ mínimo entre `room.capacity` y `roomtype.max_people`.

### Rutas

- `GET /api/reservations?hotel_id&status&from&to&client_id&room_id` → lista con
  `client`, `room` (con `roomtype`) y los campos calculados. Sin `status` excluye `CANCELLED`.
  `from`/`to` devuelven las que se cruzan con ese rango.
- `GET /api/reservations/:id` → además `services` (con `service`), `payments`, `checkin`, `checkout`.
- `GET /api/reservations/quote?room_id&start_date&end_date&number_of_guests[&exclude_id]`
  → `{ available, conflicts: [{ id, start_date, end_date, status }], nights,
  breakdown: [{ date, amount, season_id, rate_id }], room_amount, currency }`.
- `GET /api/reservations/availability?start_date&end_date[&number_of_guests][&hotel_id]`
  → habitaciones libres del hotel con `{ room, nights, room_amount }`.
- `POST /api/reservations` `{ client_id, room_id, start_date, end_date, number_of_guests, status?: 'PENDING'|'CONFIRMED', notes? }`
  → `201`. `hotel_id`, `reservation_date`, `rate_id` (tarifa de la primera noche, o `null`)
  y los montos los pone el servidor. `409` si no está disponible.
- `PATCH /api/reservations/:id` `{ client_id?, room_id?, start_date?, end_date?, number_of_guests?, notes? }`
  solo en `PENDING`/`CONFIRMED`; recalcula la estancia y conserva los servicios.
- `POST /api/reservations/:id/confirm` (`PENDING → CONFIRMED`).
- `POST /api/reservations/:id/cancel` (`PENDING|CONFIRMED → CANCELLED`; `409` si tiene pagos activos).
- `POST /api/reservations/:id/check-in` `{ time?, observation? }` → `201` con el check-in;
  desde `PENDING|CONFIRMED`, en una transacción.
- `POST /api/reservations/:id/check-out` `{ time?, observation? }` → `201`; solo desde
  `CHECKED_IN` y con `balance ≤ 0` (`409 "Saldo pendiente: <monto>"`).
- `GET /api/checkins?hotel_id&from&to`, `GET /api/checkouts?hotel_id&from&to` (solo lectura).

### Servicios de una reserva

- `GET /api/reservations/:id/services`
- `POST /api/reservations/:id/services` `{ service_id, quantity (≥1) }` → guarda
  `unit_price` con el precio del servicio en ese momento. No en `CANCELLED` ni `CHECKED_OUT`.
- `DELETE /api/reservations/:id/services/:itemId` → `204`.

### Pagos

- `GET /api/payments?hotel_id&reservation_id&from&to`, `GET /api/payments/:id`.
- `POST /api/payments` `{ reservation_id, amount (>0), method: 'CASH'|'CARD'|'TRANSFER', reference?, payment_date? }`
  → `201`. `409` si `amount > balance` o si la reserva está `CANCELLED`.
- `POST /api/payments/:id/void` → anula (`status = 'CANCELLED'`); el saldo vuelve a subir.


## Tablero (Hoy)

- `GET /api/dashboard?date=YYYY-MM-DD[&hotel_id]` (por defecto, hoy en la zona del servidor) →
  ```json
  {
    "date": "2026-12-04",
    "rooms_total": 24, "occupied": 18, "out_of_service": 1, "occupancy_rate": 0.75,
    "arrivals":   [ <reserva resumida> ],
    "departures": [ <reserva resumida> ],
    "in_house":   [ <reserva resumida> ],
    "revenue": { "month": 18640000, "previous_month": 61230000,
                 "by_method": { "CASH": 0, "CARD": 0, "TRANSFER": 0 } },
    "upcoming": [ { "date": "2026-12-05", "arrivals": 3, "departures": 2 } ],
    "alerts": [ { "type": "DEPARTURE_WITH_BALANCE", "reservation_id": 1, "room_number": "304",
                  "guest": "Nombre Apellido", "balance": 186000 } ]
  }
  ```
  `<reserva resumida>` = `{ id, room: { id, number, floor, roomtype: { name } }, client: { id, first_name, last_name }, start_date, end_date, nights, number_of_guests, status, total_amount, balance, payment_status }`.
  - Llegadas: `start_date = date` y estado `PENDING|CONFIRMED|CHECKED_IN`.
  - Salidas: `end_date = date` y estado `CHECKED_IN|CHECKED_OUT`.
  - En casa: `CHECKED_IN` con `start_date ≤ date < end_date`.
  - Ocupadas: habitaciones con una reserva `CONFIRMED|CHECKED_IN` que cubre la noche `date`.
  - Fuera de servicio: habitaciones `ACTIVE` con `available = false`.
  - Ingresos: pagos `ACTIVE` por `payment_date` del mes de `date` y del mes anterior.
  - `upcoming`: los 7 días siguientes; llegadas con `start_date = día` y salidas con `end_date = día`, ambas en estado `PENDING|CONFIRMED|CHECKED_IN`.
  Roles: `admin` y `recepcion`.

## Semilla de la demo (`frontend-Hotel/src/app/demo/semilla.json`)

La genera `npm run demo:export` en el backend a partir de la misma semilla ficticia
de `npm run db:seed`. El modo demo del navegador la carga en `localStorage` y desplaza
todas las fechas para que `reference_date` sea el día de hoy del visitante.

```json
{
  "version": 1,
  "reference_date": "2026-12-04",
  "credentials": [ { "email": "admin@posada.demo", "password": "demo-admin", "role": "admin" },
                   { "email": "recepcion@posada.demo", "password": "demo-recepcion", "role": "recepcion" } ],
  "tables": {
    "hotels": [], "room_types": [], "rooms": [], "seasons": [], "rates": [],
    "services": [], "clients": [], "users": [], "reservations": [],
    "reservation_services": [], "payments": [], "checkins": [], "checkouts": []
  }
}
```
Cada tabla guarda filas planas con los campos de los modelos (sin campos calculados,
sin contraseñas: `users` lleva `roles: string[]`). Fechas `YYYY-MM-DD` y marcas ISO.

## Base de datos y scripts del backend

- El esquema se crea con migraciones (`umzug`) en `backend-Hotel/src/database/migrations/`.
  `DB_SYNC` queda solo para pruebas; en producción se usa `npm run db:migrate`.
- `npm run db:migrate` aplica las migraciones pendientes; `npm run db:migrate:down` revierte la última.
- `npm run db:seed` crea los roles `admin` y `recepcion` y el administrador de
  `ADMIN_EMAIL`/`ADMIN_PASSWORD` (obligatorios). Con `SEED_DEMO=true` añade el hotel
  ficticio de la demo (semilla `faker` fija: siempre los mismos datos).
- `npm run demo:export` escribe `frontend-Hotel/src/app/demo/semilla.json` con esos datos.
