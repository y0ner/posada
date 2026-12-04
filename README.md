<div align="center">
  <img src="docs/assets/icono.svg" alt="Posada icon" width="96" />
  <h2>Posada</h2>
  <h4>Front desk software for small independent hotels: today's arrivals and departures, night-by-night seasonal pricing, availability without double bookings and an always-visible balance.</h4>
  <p><a href="https://posada-hotel.vercel.app/demo/"><strong>Try the live demo</strong></a></p>
  <p>
    <a href="https://github.com/y0ner/posada/releases/latest"><img src="https://img.shields.io/github/v/release/y0ner/posada?label=Release" alt="Release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/y0ner/posada" alt="License: MIT" /></a>
  </p>
  <p>English · <a href="README.es.md">Español</a></p>
  <p>
    <a href="#screenshots">Screenshots</a> &bull;
    <a href="#features">Features</a> &bull;
    <a href="#live-demo">Live demo</a> &bull;
    <a href="#tech-stack">Tech stack</a> &bull;
    <a href="#running-locally">Running locally</a> &bull;
    <a href="#project-structure">Project structure</a> &bull;
    <a href="#documentation">Documentation</a> &bull;
    <a href="#contributing">Contributing</a> &bull;
    <a href="#security">Security</a> &bull;
    <a href="#license">License</a>
  </p>
  <p>
    <a href="https://posada-hotel.vercel.app">Website</a> ·
    <a href="https://github.com/y0ner/posada/releases">Releases</a> ·
    <a href="CHANGELOG.md">Changelog</a>
  </p>
  <p>Current version: <strong>1.0.0</strong> &mdash; <a href="CHANGELOG.md">release notes</a></p>
</div>

---

## Screenshots

<table align="center">
  <tr>
    <td><img src="docs/screenshots/desktop/hoy.png" width="410" alt="Today view in desktop: key board grouped by floor, occupancy and revenue summary, arrivals, pending balance alerts, and in-house guests" /></td>
    <td><img src="docs/screenshots/desktop/reservas.png" width="410" alt="Reservations view in desktop: 14-day occupancy chart across rooms and seasons with search and status filter" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/desktop/reserva-ficha.png" width="410" alt="Reservation detail in desktop: night-by-night seasonal breakdown, additional services, economic summary, and balance" /></td>
    <td><img src="docs/screenshots/desktop/facturacion.png" width="410" alt="Billing view in desktop: period revenue by payment method, accounts receivable, and payment history" /></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile/hoy.png" width="200" alt="Today view on mobile: occupancy summary, pending balance departure alert, and departure cards" />
  <img src="docs/screenshots/mobile/reserva-ficha.png" width="200" alt="Reservation detail on mobile: stay dates, guest info, seasons applied, and action buttons" />
  <img src="docs/screenshots/mobile/habitaciones.png" width="200" alt="Rooms view on mobile: floor-by-floor key board showing room types, availability, and current guests" />
  <img src="docs/screenshots/mobile/huesped.png" width="200" alt="Guest profile on mobile: contact details and cumulative financial summary across stays" />
</p>

<p align="center"><em>Screenshots of the browser demo taken at 1440×900 (desktop) and 412×915 (mobile) with synthetic data.</em></p>

## Features

Posada is built for independent hotels with 10 to 60 rooms. All business calculations and state guards run on the server (and are mirrored in the browser demo) under the contract in [docs/api.md](docs/api.md).

- **Today (`Hoy`)**: Key board grouped by floor (`Libre`, `Ocupada`, `Llega hoy`, `Sale hoy`, `Fuera de servicio`), daily occupancy and monthly revenue summary, arrivals, departures, in-house guests, 7-day forecast, and alerts for departures with an unpaid balance.
- **Reservations (`Reservas`)**: 14-day occupancy chart across rooms and seasons, search by code or guest, status workflow (`PENDING` → `CONFIRMED` → `CHECKED_IN` → `CHECKED_OUT`, or `CANCELLED`), and a reservation detail view with night-by-night breakdown, services, and payments.
- **Rooms (`Habitaciones`)**: Floor-by-floor key board or table view with availability filters, room type, capacity, base price, and out-of-service status.
- **Guests (`Huéspedes`)**: Directory searchable by name, document, or email, unique document validation per hotel, contact details, and cumulative balance across all active reservations.
- **Billing (`Facturación`)**: Period revenue grouped by payment method (`CASH`, `CARD`, `TRANSFER`), accounts receivable, partial or full payment registration (capped at the remaining balance), and payment voiding.
- **Catalog (`Catálogo`, `admin` only)**: Multi-hotel setup, room types, non-overlapping seasons with a 12-month timeline and gap detection, `season × room type` night rate matrix, and additional services.
- **Users and roles (`Usuarios`, `admin` only)**: Per-hotel accounts with `admin` (full catalog, users, and multi-hotel switching) and `recepcion` (daily front-desk operations for their assigned hotel), backed by 15-minute JWTs and rotating 7-day refresh tokens.

### Business Rules

- **Night-by-night seasonal pricing**: When a stay crosses seasons, each night is priced individually using the active rate for that season and room type, falling back to `base_price × price_multiplier` or the room's `base_price`.
- **No double bookings**: Availability checks use half-open intervals `[start_date, end_date)` over `PENDING`, `CONFIRMED`, and `CHECKED_IN` stays (a guest's check-out date can match another guest's arrival date) and enforce guest capacity (`min(room.capacity, roomtype.max_people)`).
- **Always-visible balance**: `balance = room_amount + services_amount - active_payments`, computed from `DECIMAL(12,2)` values with frozen unit prices on reservation services (`payment_status`: `UNPAID`, `PARTIAL`, `PAID`).
- **Protected transitions**: Check-out is blocked while `balance > 0`, and cancellation is disabled while active payments exist.

## Live demo

The public demo at [https://posada-hotel.vercel.app/demo/](https://posada-hotel.vercel.app/demo/) runs entirely in your browser with synthetic hotel data (`Hotel Los Almendros`) and requires no backend server.

- Dates shift automatically so the seed reference date matches your current day.
- Changes are stored only in that browser's `localStorage`; click **Reiniciar demo** in the top banner to reset everything back to the original seed.

| Role | Email | Password |
| :--- | :--- | :--- |
| `admin` | `admin@posada.demo` | `demo-admin` |
| `recepcion` | `recepcion@posada.demo` | `demo-recepcion` |

## Tech stack

| Layer | Technologies |
| :--- | :--- |
| Frontend | Angular 20, PrimeNG 20, Tailwind CSS 4, RxJS, TypeScript |
| Backend | Node.js, Express 5, Sequelize, TypeScript, Zod, Helmet, JWT |
| Database | SQLite (default via `sqlite3`), PostgreSQL (`pg`), or MySQL (`mysql2`), with `umzug` migrations |
| Testing | Vitest + Supertest (`backend-Hotel`), Jasmine + Karma (`frontend-Hotel`) |

## Running locally

### Requirements

- **Node.js 22+** (pinned in [`.nvmrc`](.nvmrc)) and `npm`.

Clone the repository first:

```bash
git clone https://github.com/y0ner/posada.git
cd posada
```

### 1. Backend (`backend-Hotel`)

```bash
cd backend-Hotel
cp .env.example .env
npm install
```

Edit `backend-Hotel/.env` and set `JWT_SECRET` (minimum 32 characters, e.g. `openssl rand -hex 32`), `ADMIN_EMAIL`, and `ADMIN_PASSWORD` (minimum 8 characters). Set `SEED_DEMO=true` if you want to load the synthetic demo hotel alongside the initial admin user.

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

The API listens on `http://localhost:4000` by default (SQLite stores data in `./data/posada.sqlite`).

### 2. Frontend (`frontend-Hotel`)

In a second terminal:

```bash
cd frontend-Hotel
npm install
npm start
```

Open `http://localhost:4200` in your browser.

### 3. Browser demo locally (no backend)

From `frontend-Hotel/`:

```bash
npx ng serve --configuration demo
```

For production deployment with PostgreSQL, MySQL, or SQLite and Nginx, see [docs/self-hosting.md](docs/self-hosting.md).

## Project structure

```text
posada/
├── backend-Hotel/     # Express 5 + Sequelize REST API, domain logic, migrations, and tests
├── frontend-Hotel/    # Angular 20 + PrimeNG 20 app and standalone browser demo mode
├── docs/              # API contract, architecture, self-hosting guides, manuals, and screenshots
└── website/           # Public landing page
```

## Documentation

- [API contract (`docs/api.md`)](docs/api.md) — Endpoints, status transitions, pricing, availability, and error format.
- [Architecture (`docs/architecture.md`)](docs/architecture.md) — Layer diagrams, request flow, browser demo mode, and data model.
- [Self-hosting guide (`docs/self-hosting.md`)](docs/self-hosting.md) — Production setup, environment variables, database engines, Nginx, and backups ([Español](docs/self-hosting.es.md)).
- [User manual (`docs/manual-usuario.md`)](docs/manual-usuario.md) — Front-desk operational guide in Spanish.
- [Systems manual (`docs/manual-sistemas.md`)](docs/manual-sistemas.md) — Technical and administrative system documentation in Spanish.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) ([Español](CONTRIBUTING.es.md)) for local setup, CI checks, code style, and non-negotiable business rules.

## Security

Do not report security vulnerabilities in public issues or pull requests. Follow the private reporting process in [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE) — Copyright (c) 2025-2026 [Yoner Isaza](https://github.com/y0ner).
