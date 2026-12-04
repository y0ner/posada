# Changelog

All notable changes to this project will be documented in this file.

The format is based on Keep a Changelog.

## [1.0.0] - 2026-12-03

### Added

- Multi-engine database configuration supporting SQLite (`./data/posada.sqlite`) by default alongside PostgreSQL and MySQL (`backend-Hotel/src/config/env.ts`, `backend-Hotel/src/database/db.ts`, `backend-Hotel/.env.example`).
- Code-based role permissions (`PERMISOS` in `backend-Hotel/src/auth/permisos.ts`) for `admin` and `recepcion` roles, enforced on every protected endpoint by `authMiddleware`.
- Rotating 7-day refresh tokens stored as SHA-256 hashes in `refresh_tokens`, paired with 15-minute JWT access tokens (`POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`).
- IP-based rate limiting on `POST /api/auth/login` (10 attempts per 15 minutes), `helmet` security headers, and `CORS_ORIGIN` allowlist validation.
- Night-by-night reservation quoting (`GET /api/reservations/quote`) and availability search (`GET /api/reservations/availability`) using active seasons and room-type rates (with `base_price * price_multiplier` fallback) in pure domain functions (`backend-Hotel/src/domain/reservas.ts`).
- Double-booking prevention over half-open intervals `[start_date, end_date)` for `PENDING`, `CONFIRMED`, and `CHECKED_IN` reservations, allowing checkout day to match another guest's arrival day, plus guest capacity checks (`min(room.capacity, roomtype.max_people)`).
- Server-calculated reservation totals and balances (`nights`, `room_amount`, `services_amount`, `total_amount`, `paid_amount`, `balance`, `payment_status`: `UNPAID` | `PARTIAL` | `PAID`) with frozen `unit_price` on `reservationservices`.
- Transactional reservation lifecycle endpoints: `POST /api/reservations/:id/confirm`, `POST /api/reservations/:id/cancel` (blocked if active payments exist), `POST /api/reservations/:id/check-in`, `POST /api/reservations/:id/check-out` (blocked if `balance > 0`), and `POST /api/payments/:id/void`.
- Catalog conflict guards returning `409`: unique room number per hotel, non-overlapping active seasons per hotel, single active rate per `(season_id, roomtype_id)`, and unique client document per hotel.
- Request validation with `zod` (`validar()` returning `400` with `fields`), centralized error handling (`manejadorDeErrores`, `HttpError`, JSON `404` on `/api`), and `GET /api/health`.
- Automated Vitest + Supertest test suite (`npm test`, `npm run typecheck`) and GitHub Actions CI workflow (`.github/workflows/ci.yml`) running backend and frontend checks on Node `22`.
- API contract specification (`docs/api.md`), MIT `LICENSE`, `.nvmrc`, `.github/pull_request_template.md`, issue templates, and project guides.
- Redesigned Angular front desk ("key board" design): Today (key board by floor, arrivals, departures, in-house guests, next 7 days and balance alerts), Reservations (14-day occupancy chart, new reservation with server-side quote, reservation detail with services, payments, check-in and check-out), Rooms, Guests, Billing (revenue by method, voiding, accounts receivable), Catalog and Users, with a bottom navigation bar on mobile.
- Front desk dashboard endpoint (`GET /api/dashboard`).
- `umzug` migrations (`npm run db:migrate`, `npm run db:migrate:down`), initial seed (`npm run db:seed`) and a deterministic fictitious demo hotel (`npm run demo:export`).
- HTTP integration tests for authentication, permissions, reservations, payments, catalog and dashboard.
- Browser-only public demo (`ng build --configuration demo`): an HTTP interceptor answers the API contract from `localStorage` with fictitious data, shows the demo credentials on the login screen and offers "Reiniciar demo". It is loaded lazily and never ships in the production bundle.
- Public website (`website/`), README in English and Spanish, user manual and systems manual in Spanish, and real screenshots (`docs/screenshots/`).

### Changed

- The frontend talks to the API from a single place (`environment.apiUrl`) through an interceptor that refreshes the session once on `401`, and every route is lazy-loaded (initial production bundle about 530 kB).
- Converted monetary columns (`base_price`, `amount`, `price`, `room_amount`, `unit_price`) from `FLOAT` to `DECIMAL(12,2)` (and `price_multiplier` to `DECIMAL(8,4)`) with numeric getters.
- Converted stay and season dates (`start_date`, `end_date`) to `DATEONLY` (`YYYY-MM-DD`).
- Standardized REST endpoints to lowercase plural kebab-case under `/api` (such as `/api/room-types`, `/api/reservations/:id/check-in`, `/api/payments/:id/void`), using `PATCH` for partial updates and logical `DELETE` returning `204`.
- Replaced `PAID` reservation status and stored `total_amount` with derived `payment_status` and `balance`; reservation statuses are now `PENDING`, `CONFIRMED`, `CHECKED_IN`, `CHECKED_OUT`, and `CANCELLED`.
- Standardized `User.status` (`ACTIVE` | `INACTIVE`), excluded `password` via `defaultScope` and `toJSON()`, and restricted password hashing to creation or explicit password changes.
- Enforced multi-hotel isolation via `hotel_id` from the authenticated session (`hotelActivo`, `puedeVerHotel`), allowing `admin` users to scope list queries with `?hotel_id=`.

### Removed

- Public registration (`POST /api/register`), unauthenticated `/public` and `/refresk-token` routes, `devAuthMiddleware` bypass, and database permission tables (`resources`, `resource_roles`, `role_users` endpoints).
- Legacy Oracle and SQL Server dialects and automatic `sequelize.sync({ alter: true })` schema modification at startup (`DB_SYNC` now defaults to `false`).
- Legacy `/logic`, `/hotel/:hotelId`, `/find/byDateRange`, and direct `POST /api/checkins` / `POST /api/checkouts` endpoints.

### Security

- Removed hardcoded `"secret"` JWT fallback; server startup fails if `JWT_SECRET` is missing or shorter than 32 characters.
- Prevented leaking internal exception messages (`error.message`), stack traces, or password hashes in API responses.
