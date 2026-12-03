# Modo demo en el navegador (`core/demo`)

Simula la API REST de Posada (`docs/api.md`) directamente en el navegador usando `localStorage` (`posada-demo-v1`), sin backend ni red.

## Arquitectura

- `almacen.ts`: carga `src/app/demo/semilla.json` la primera vez, desplaza las fechas (`YYYY-MM-DD` e ISO 8601) para que `reference_date` coincida con el día actual del visitante, mantiene contadores autoincrementales por tabla y se recupera recargando la semilla si `localStorage` falla o contiene datos corruptos.
- `dominio/`: funciones puras portadas del backend (`reservas.ts`, `catalogo.ts`, `permisos.ts`, `tablero.ts`).
- `rutas/`: manejadores por módulo con las mismas validaciones, códigos HTTP (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`), cálculos y filtros del servidor.
- `enrutador.ts`: resuelve rutas, verifica el access token JWT simulado y valida permisos con `PERMISOS` y `puedeAcceder`.
- `demo.interceptor.ts`: cuando `environment.demo` es `true`, intercepta toda llamada a `environment.apiUrl` con una demora simulada de 120–250 ms y devuelve `HttpResponse` o `HttpErrorResponse` (`{ error, fields? }`). Cuando `environment.demo` es `false`, deja pasar las peticiones sin efecto.
- `demo.providers.ts`: provee `REINICIO_DEMO` solo cuando `environment.demo` es `true`; en caso contrario `proveedoresDemo` queda vacío (`[]`).

## Rutas simuladas (contrato `docs/api.md`)

| Módulo | Método | Ruta | Acceso | Manejador |
| :--- | :--- | :--- | :--- | :--- |
| Salud | `GET` | `/api/health` | Público | `rutas/auth.ts#health` |
| Auth | `POST` | `/api/auth/login` | Público | `rutas/auth.ts#login` |
| Auth | `POST` | `/api/auth/refresh` | Público | `rutas/auth.ts#refresh` |
| Auth | `POST` | `/api/auth/logout` | `admin`, `recepcion` | `rutas/auth.ts#logout` |
| Auth | `GET` | `/api/auth/me` | `admin`, `recepcion` | `rutas/auth.ts#me` |
| Roles | `GET` | `/api/roles` | `admin` | `rutas/users.ts#getAllRoles` |
| Usuarios | `GET` | `/api/users` | `admin` | `rutas/users.ts#getAllUsers` |
| Usuarios | `GET` | `/api/users/:id` | `admin` | `rutas/users.ts#getUserById` |
| Usuarios | `POST` | `/api/users` | `admin` | `rutas/users.ts#createUser` |
| Usuarios | `PATCH` | `/api/users/:id` | `admin` | `rutas/users.ts#updateUser` |
| Usuarios | `DELETE` | `/api/users/:id` | `admin` | `rutas/users.ts#deleteUser` |
| Hoteles | `GET` | `/api/hotels` | `admin`, `recepcion` | `rutas/hotels.ts#getAllHotels` |
| Hoteles | `GET` | `/api/hotels/:id` | `admin`, `recepcion` | `rutas/hotels.ts#getHotelById` |
| Hoteles | `POST` | `/api/hotels` | `admin` | `rutas/hotels.ts#createHotel` |
| Hoteles | `PATCH` | `/api/hotels/:id` | `admin` | `rutas/hotels.ts#updateHotel` |
| Hoteles | `DELETE` | `/api/hotels/:id` | `admin` | `rutas/hotels.ts#deleteHotel` |
| Tipos de habitación | `GET` | `/api/room-types` | `admin`, `recepcion` | `rutas/room-types.ts#getAllRoomTypes` |
| Tipos de habitación | `GET` | `/api/room-types/:id` | `admin`, `recepcion` | `rutas/room-types.ts#getRoomTypeById` |
| Tipos de habitación | `POST` | `/api/room-types` | `admin` | `rutas/room-types.ts#createRoomType` |
| Tipos de habitación | `PATCH` | `/api/room-types/:id` | `admin` | `rutas/room-types.ts#updateRoomType` |
| Tipos de habitación | `DELETE` | `/api/room-types/:id` | `admin` | `rutas/room-types.ts#deleteRoomType` |
| Habitaciones | `GET` | `/api/rooms` | `admin`, `recepcion` | `rutas/rooms.ts#getAllRooms` |
| Habitaciones | `GET` | `/api/rooms/:id` | `admin`, `recepcion` | `rutas/rooms.ts#getRoomById` |
| Habitaciones | `POST` | `/api/rooms` | `admin` | `rutas/rooms.ts#createRoom` |
| Habitaciones | `PATCH` | `/api/rooms/:id` | `admin` | `rutas/rooms.ts#updateRoom` |
| Habitaciones | `DELETE` | `/api/rooms/:id` | `admin` | `rutas/rooms.ts#deleteRoom` |
| Temporadas | `GET` | `/api/seasons` | `admin`, `recepcion` | `rutas/seasons.ts#getAllSeasons` |
| Temporadas | `GET` | `/api/seasons/:id` | `admin`, `recepcion` | `rutas/seasons.ts#getSeasonById` |
| Temporadas | `POST` | `/api/seasons` | `admin` | `rutas/seasons.ts#createSeason` |
| Temporadas | `PATCH` | `/api/seasons/:id` | `admin` | `rutas/seasons.ts#updateSeason` |
| Temporadas | `DELETE` | `/api/seasons/:id` | `admin` | `rutas/seasons.ts#deleteSeason` |
| Tarifas | `GET` | `/api/rates` | `admin`, `recepcion` | `rutas/rates.ts#getAllRates` |
| Tarifas | `GET` | `/api/rates/:id` | `admin`, `recepcion` | `rutas/rates.ts#getRateById` |
| Tarifas | `POST` | `/api/rates` | `admin` | `rutas/rates.ts#createRate` |
| Tarifas | `PATCH` | `/api/rates/:id` | `admin` | `rutas/rates.ts#updateRate` |
| Tarifas | `DELETE` | `/api/rates/:id` | `admin` | `rutas/rates.ts#deleteRate` |
| Servicios | `GET` | `/api/services` | `admin`, `recepcion` | `rutas/services.ts#getAllServices` |
| Servicios | `GET` | `/api/services/:id` | `admin`, `recepcion` | `rutas/services.ts#getServiceById` |
| Servicios | `POST` | `/api/services` | `admin` | `rutas/services.ts#createService` |
| Servicios | `PATCH` | `/api/services/:id` | `admin` | `rutas/services.ts#updateService` |
| Servicios | `DELETE` | `/api/services/:id` | `admin` | `rutas/services.ts#deleteService` |
| Clientes | `GET` | `/api/clients` | `admin`, `recepcion` | `rutas/clients.ts#getAllClients` |
| Clientes | `GET` | `/api/clients/:id` | `admin`, `recepcion` | `rutas/clients.ts#getClientById` |
| Clientes | `POST` | `/api/clients` | `admin`, `recepcion` | `rutas/clients.ts#createClient` |
| Clientes | `PATCH` | `/api/clients/:id` | `admin`, `recepcion` | `rutas/clients.ts#updateClient` |
| Clientes | `DELETE` | `/api/clients/:id` | `admin`, `recepcion` | `rutas/clients.ts#deleteClient` |
| Reservas | `GET` | `/api/reservations` | `admin`, `recepcion` | `rutas/reservations.ts#getAllReservations` |
| Reservas | `GET` | `/api/reservations/quote` | `admin`, `recepcion` | `rutas/reservations.ts#quoteReservation` |
| Reservas | `GET` | `/api/reservations/availability` | `admin`, `recepcion` | `rutas/reservations.ts#checkAvailability` |
| Reservas | `GET` | `/api/reservations/:id` | `admin`, `recepcion` | `rutas/reservations.ts#getReservationById` |
| Reservas | `POST` | `/api/reservations` | `admin`, `recepcion` | `rutas/reservations.ts#createReservation` |
| Reservas | `PATCH` | `/api/reservations/:id` | `admin`, `recepcion` | `rutas/reservations.ts#updateReservation` |
| Reservas | `POST` | `/api/reservations/:id/confirm` | `admin`, `recepcion` | `rutas/reservations.ts#confirmReservation` |
| Reservas | `POST` | `/api/reservations/:id/cancel` | `admin`, `recepcion` | `rutas/reservations.ts#cancelReservation` |
| Reservas | `POST` | `/api/reservations/:id/check-in` | `admin`, `recepcion` | `rutas/reservations.ts#checkInReservation` |
| Reservas | `POST` | `/api/reservations/:id/check-out` | `admin`, `recepcion` | `rutas/reservations.ts#checkOutReservation` |
| Servicios de reserva | `GET` | `/api/reservations/:id/services` | `admin`, `recepcion` | `rutas/reservation-services.ts#getServicesByReservation` |
| Servicios de reserva | `POST` | `/api/reservations/:id/services` | `admin`, `recepcion` | `rutas/reservation-services.ts#createReservationService` |
| Servicios de reserva | `DELETE` | `/api/reservations/:id/services/:itemId` | `admin`, `recepcion` | `rutas/reservation-services.ts#deleteReservationService` |
| Check-ins | `GET` | `/api/checkins` | `admin`, `recepcion` | `rutas/estancias.ts#getAllCheckins` |
| Check-outs | `GET` | `/api/checkouts` | `admin`, `recepcion` | `rutas/estancias.ts#getAllCheckouts` |
| Pagos | `GET` | `/api/payments` | `admin`, `recepcion` | `rutas/payments.ts#getAllPayments` |
| Pagos | `GET` | `/api/payments/:id` | `admin`, `recepcion` | `rutas/payments.ts#getPaymentById` |
| Pagos | `POST` | `/api/payments` | `admin`, `recepcion` | `rutas/payments.ts#createPayment` |
| Pagos | `POST` | `/api/payments/:id/void` | `admin`, `recepcion` | `rutas/payments.ts#voidPayment` |
| Tablero | `GET` | `/api/dashboard` | `admin`, `recepcion` | `rutas/dashboard.ts#getDashboard` |
