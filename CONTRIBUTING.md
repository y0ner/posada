# Contributing to Posada

> Español: [CONTRIBUTING.es.md](CONTRIBUTING.es.md)

Thank you for contributing to Posada. Please read [docs/api.md](docs/api.md) before modifying API endpoints, business rules, or data models.

## 1. Local Environment Setup

1. **Node.js 22**: use the version pinned in [`.nvmrc`](.nvmrc) (`backend-Hotel/package.json` requires `node >= 22`).
2. **Install dependencies** in both subprojects:
   ```bash
   cd backend-Hotel && npm ci
   cd ../frontend-Hotel && npm ci
   ```
3. **Configure backend environment**:
   ```bash
   cd ../backend-Hotel
   cp .env.example .env
   ```
   Set `JWT_SECRET` in `backend-Hotel/.env` to a random string of at least 32 characters (for example with `openssl rand -hex 32`), and set `ADMIN_EMAIL` / `ADMIN_PASSWORD` before seeding.
4. **Initialize the local SQLite database** (default `DB_ENGINE=sqlite`, `DB_STORAGE=./data/posada.sqlite`):
   ```bash
   npm run db:migrate
   SEED_DEMO=true npm run db:seed
   ```
5. **Run development servers** in separate terminals:
   - Backend (`backend-Hotel/`): `npm run dev` (Express on port `4000`)
   - Frontend (`frontend-Hotel/`): `npm start` (`ng serve` on port `4200`)
   - To build the standalone browser demo without a backend (`frontend-Hotel/`): `npx ng build --configuration demo` (seed exported via `npm run demo:export` in `backend-Hotel/`).

## 2. Repository Structure

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/          # Bug report and feature request templates
│   ├── workflows/ci.yml         # CI checks for backend and frontend
│   └── pull_request_template.md # Required PR checklist
├── backend-Hotel/
│   ├── src/
│   │   ├── auth/                # JWT tokens, refresh rotation, PERMISOS table
│   │   ├── config/              # Zod-validated environment configuration
│   │   ├── controllers/         # HTTP request handlers
│   │   ├── database/            # Sequelize setup, migrations, and seeds
│   │   ├── domain/              # Pure business logic (pricing, overlaps, balances)
│   │   ├── http/                # HttpError, validar(), session helpers
│   │   ├── middleware/          # authMiddleware and central error handler
│   │   ├── models/              # Sequelize models and associations
│   │   ├── routes/              # Express route definitions
│   │   ├── scripts/             # Migration, seed, and demo export scripts
│   │   └── services/            # Transactional queries and serialization
│   └── tests/                   # Vitest unit and Supertest HTTP integration tests
├── frontend-Hotel/
│   ├── src/app/
│   │   ├── core/                # Auth and demo HTTP interceptors
│   │   ├── demo/                # Browser demo seed (semilla.json)
│   │   ├── guards/              # Route guards
│   │   ├── models/              # TypeScript interfaces
│   │   ├── services/            # API HTTP services
│   │   └── components/          # Angular standalone UI components
│   └── src/environments/        # Development, production, and demo configs
└── docs/
    ├── api.md                   # Source of truth for API routes and rules
    ├── architecture.md          # Layer diagrams, data model, reservation states
    └── self-hosting.md          # Self-hosting deployment guides (EN / ES)
```

## 3. Running Tests and CI Checks

### Local Verification

From `backend-Hotel/`:

```bash
npm run typecheck
npm test
npm run build
```

From `frontend-Hotel/`:

```bash
npx ng build
npx ng test --watch=false
```

### Continuous Integration (`.github/workflows/ci.yml`)

Every `pull_request` and push to `main` or `dev` runs two jobs on `ubuntu-latest` with Node `22`:

- **`backend`**: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`
- **`frontend`**: `npm ci`, `npx ng build`, `npx ng test --watch=false --browsers=ChromeHeadless`

Wait for all CI checks to pass before requesting a review.

## 4. Conventions and Pull Requests

- **Branches**: use `feat/<topic>`, `fix/<topic>`, or `docs/<topic>`.
- **Commit messages**: follow Conventional Commits in Spanish, for example `feat(reservas): calcula saldo al registrar pago`, `fix(auth): valida longitud de JWT_SECRET`, or `docs(api): aclara filtro de temporadas`.
- **Pull requests**: open PRs against `dev` (never directly against `main`) and complete [`.github/pull_request_template.md`](.github/pull_request_template.md).
- **Code style**: 2-space indentation; double quotes in `backend-Hotel/` and single quotes in `frontend-Hotel/`. Keep TypeScript `strict` clean, validate all request inputs with `zod` via `validar(...)`, throw `HttpError` instead of manually crafting error responses, never leak raw `error.message` or password hashes, and keep [docs/api.md](docs/api.md) synchronized if an endpoint or rule changes.
- **License**: contributions are licensed under the MIT License ([LICENSE](LICENSE)).

## 5. Non-Negotiable Business Rules

Every change must preserve the core domain invariants documented in [docs/api.md](docs/api.md):

1. **No double bookings**: stays use half-open intervals `[start_date, end_date)` across `PENDING`, `CONFIRMED`, and `CHECKED_IN` reservations so checkout day can equal another guest's arrival day, and guest count cannot exceed `min(room.capacity, roomtype.max_people)`.
2. **Server-side nightly pricing**: each night takes the active rate for the most recent active season (`start_date <= night <= end_date`) and room type, falling back to `base_price * price_multiplier` or `base_price`.
3. **Computed balances**: `PAID` is a derived `payment_status` (`UNPAID`, `PARTIAL`, `PAID`), never a reservation status; `services_amount`, `total_amount`, `paid_amount`, and `balance` are computed from active services (with frozen `unit_price`) and active payments stored as `DECIMAL(12,2)`.
4. **Protected lifecycle transitions**: reservations move `PENDING -> CONFIRMED -> CHECKED_IN -> CHECKED_OUT` (or `CANCELLED` from `PENDING`/`CONFIRMED` only with zero active payments); check-out requires `CHECKED_IN` and `balance <= 0`, and payments cannot exceed `balance` or target cancelled stays.
5. **Tenant isolation and logical deletes**: non-admin users can only access their own `hotel_id` (other hotels return `404`), `DELETE` endpoints perform soft deletion (`status = 'INACTIVE'`, `204`), and catalog constraints enforce unique room numbers/client documents per hotel, non-overlapping active seasons, and one active rate per `(season_id, roomtype_id)`.

Read [docs/api.md](docs/api.md) for the complete API and business rule specification.
