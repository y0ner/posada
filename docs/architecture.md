# Architecture Overview

Posada separates its Angular 20 client from its Express 5 + Sequelize REST API while keeping the public browser demo running on the exact same API contract defined in [docs/api.md](api.md).

## 1. Layered Architecture

```mermaid
flowchart TB
    UI["Angular 20 Frontend"]

    subgraph Server["Server Mode"]
        AI["Auth HTTP Interceptor"]
        API["Express 5 API - Helmet, CORS, Rate Limit"]
        RT["Express Routes"]
        AUTH["authMiddleware and PERMISOS"]
        CTRL["Controllers and Zod Validation"]
        DOM["Pure Domain Logic - src/domain"]
        SRV["Services - src/services"]
        ORM["Sequelize Models"]
        DB["SQLite / PostgreSQL / MySQL"]
        ERR["Central Error Handler"]

        UI --> AI
        AI --> API
        API --> RT
        RT -->|Public endpoints| CTRL
        RT -->|Protected endpoints| AUTH
        AUTH --> CTRL
        CTRL --> DOM
        CTRL --> SRV
        SRV --> DOM
        SRV --> ORM
        ORM --> DB
        AUTH -.-> ERR
        CTRL -.-> ERR
    end

    subgraph Demo["Browser Demo Mode"]
        DI["Demo HTTP Interceptor"]
        LS["localStorage State"]
        SEED["semilla.json"]

        UI --> DI
        DI <--> LS
        SEED -->|Initial hydration| LS
    end
```

### Request Flow (Server Mode)

1. **Frontend (`frontend-Hotel/`)**: Angular components call HTTP services targeting `environment.apiUrl`. The functional auth interceptor attaches `Authorization: Bearer <accessToken>` and transparently rotates expired access tokens via `POST /api/auth/refresh`.
2. **Express Platform (`backend-Hotel/src/app.ts`)**: Applies `helmet()`, `cors({ origin: env.CORS_ORIGIN })`, `express.json({ limit: "100kb" })`, and `morgan("dev")` (outside tests). Public endpoints (`GET /api/health`, `POST /api/auth/login` with `express-rate-limit`, and `POST /api/auth/refresh`) bypass `authMiddleware`.
3. **Authentication & RBAC (`src/middleware/auth.ts`, `src/auth/`)**: `authMiddleware` validates the 15-minute JWT access token, loads the active `User` and active `Role` records, attaches `req.user`, and checks `"<METHOD> <Express route>"` against the code-defined `PERMISOS` table (`admin` and `recepcion`). Refresh tokens (7 days) are stored as SHA-256 hashes in `refresh_tokens` and rotated on use.
4. **Controllers & Validation (`src/controllers/`, `src/http/`)**: Controllers parse request inputs with `zod` schemas via `validar(...)` (throwing `HttpError 400` with `fields`), enforce hotel isolation using `hotelActivo` / `puedeVerHotel`, and never craft raw error responses.
5. **Pure Domain & Services (`src/domain/`, `src/services/`)**: Pure TypeScript modules (such as `domain/reservas.ts` and `domain/catalogo.ts`) encapsulate night-by-night pricing, interval overlap math, balance calculation, and season overlap checks with no database dependency. Services coordinate Sequelize transactions (`sequelize.transaction`) and serialize numeric `DECIMAL` amounts and computed fields.
6. **Persistence (`src/database/`, `src/models/`)**: Sequelize supports SQLite (`./data/posada.sqlite` by default), PostgreSQL, and MySQL. Schema creation in deployed environments uses `umzug` migrations (`npm run db:migrate`).
7. **Central Error Handling (`src/middleware/errores.ts`)**: Converts `HttpError`, Sequelize unique/validation errors, and malformed JSON into `{ error, fields? }` without exposing internal `error.message` details on `500` responses.

### Browser Demo Mode

When built with the `demo` Angular configuration, the demo HTTP interceptor intercepts `/api/*` requests in the browser, hydrates `localStorage` from `frontend-Hotel/src/app/demo/semilla.json` (exported from the same deterministic seed script as `npm run db:seed`), shifts dates relative to `reference_date`, and executes the same contract locally without a backend server.

## 2. Data Model

All entities, columns, and relationships correspond to the Sequelize definitions in `backend-Hotel/src/models/`. Note that the physical SQL table names for room types and reservation services are `roomtypes` and `reservationservices` (while `semilla.json` exports them under `room_types` and `reservation_services`).

```mermaid
erDiagram
    hotels {
        int id PK
        string name
        string address
        string city
        string country
        string phone
        int stars
        enum status
    }

    users {
        int id PK
        string username
        string email UK
        string password
        enum status
        string avatar
        int hotel_id FK
    }

    roles {
        int id PK
        string name
        enum is_active
    }

    role_users {
        int id PK
        int user_id FK
        int role_id FK
        enum is_active
    }

    refresh_tokens {
        int id PK
        int user_id FK
        string token UK
        string device_info
        boolean is_valid
        datetime expires_at
        datetime created_at
        datetime updated_at
    }

    roomtypes {
        int id PK
        string name
        text description
        int max_people
        boolean includes_breakfast
        enum status
    }

    rooms {
        int id PK
        int number "unique per hotel"
        int floor
        int capacity
        text description
        decimal base_price "DECIMAL 12,2"
        boolean available
        int roomtype_id FK
        int hotel_id FK
        enum status
    }

    seasons {
        int id PK
        string name
        date start_date
        date end_date
        decimal price_multiplier "DECIMAL 8,4"
        int hotel_id FK
        enum status
    }

    rates {
        int id PK
        decimal amount "DECIMAL 12,2"
        string currency
        text description
        boolean refundable
        int season_id FK
        int roomtype_id FK
        enum status
    }

    services {
        int id PK
        string name
        text description
        decimal price "DECIMAL 12,2"
        string category
        enum status
    }

    clients {
        int id PK
        string first_name
        string last_name
        string document "unique per hotel"
        string phone
        string email
        string nationality
        int hotel_id FK
        enum status
    }

    reservations {
        int id PK
        datetime reservation_date
        date start_date
        date end_date
        datetime checkin_date
        datetime checkout_date
        int number_of_guests
        decimal room_amount "DECIMAL 12,2"
        text notes
        int client_id FK
        int room_id FK
        int rate_id FK
        int hotel_id FK
        enum status
    }

    reservationservices {
        int id PK
        int quantity
        decimal unit_price "DECIMAL 12,2"
        int reservation_id FK
        int service_id FK
        enum status
    }

    payments {
        int id PK
        decimal amount "DECIMAL 12,2"
        enum method
        string currency
        datetime payment_date
        string reference
        int reservation_id FK
        enum status
    }

    checkins {
        int id PK
        datetime time
        text observation
        int reservation_id FK "unique"
    }

    checkouts {
        int id PK
        datetime time
        text observation
        int reservation_id FK "unique"
    }

    hotels ||--o{ users : "employs"
    hotels ||--o{ rooms : "contains"
    hotels ||--o{ seasons : "defines"
    hotels ||--o{ clients : "registers"
    hotels ||--o{ reservations : "hosts"
    users ||--o{ role_users : "assigned"
    roles ||--o{ role_users : "grants"
    users ||--o{ refresh_tokens : "owns"
    roomtypes ||--o{ rooms : "categorizes"
    roomtypes ||--o{ rates : "priced by"
    seasons ||--o{ rates : "sets"
    rates |o--o{ reservations : "quoted on"
    clients ||--o{ reservations : "books"
    rooms ||--o{ reservations : "allocated to"
    reservations ||--o{ reservationservices : "includes"
    services ||--o{ reservationservices : "billed as"
    reservations ||--o{ payments : "receives"
    reservations ||--o| checkins : "records"
    reservations ||--o| checkouts : "records"
```

### Derived Reservation Fields

`reservations` persists only `room_amount` (computed at booking/update time from nightly rates). `nights`, `services_amount`, `total_amount`, `paid_amount`, `balance`, and `payment_status` (`UNPAID`, `PARTIAL`, `PAID`) are computed at read/validation time by `calcularMontos()` from active `reservationservices` (`quantity * unit_price`) and active `payments`.

## 3. Reservation Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING : create default
    [*] --> CONFIRMED : create confirmed
    PENDING --> CONFIRMED : confirm
    PENDING --> CHECKED_IN : check-in
    PENDING --> CANCELLED : cancel without active payments
    CONFIRMED --> CHECKED_IN : check-in
    CONFIRMED --> CANCELLED : cancel without active payments
    CHECKED_IN --> CHECKED_OUT : check-out when balance is zero or less
    CHECKED_OUT --> [*]
    CANCELLED --> [*]
```

### Transition Rules

- **Occupancy**: Reservations in `PENDING`, `CONFIRMED`, or `CHECKED_IN` block room availability over the half-open date interval `[start_date, end_date)` so a same-day checkout and arrival do not conflict.
- **Check-in (`POST /api/reservations/:id/check-in`)**: Allowed from `PENDING` or `CONFIRMED` inside a database transaction that creates the `checkins` record and sets `checkin_date`.
- **Cancellation (`POST /api/reservations/:id/cancel`)**: Allowed from `PENDING` or `CONFIRMED` only if there are no `ACTIVE` payments (`409` otherwise).
- **Check-out (`POST /api/reservations/:id/check-out`)**: Allowed only from `CHECKED_IN` when `balance <= 0` (`409` with the remaining balance otherwise), inside a transaction that creates the `checkouts` record and sets `checkout_date`.
- **Payment Status**: Payment is tracked independently via `payment_status` (`UNPAID`, `PARTIAL`, `PAID`); voiding a payment via `POST /api/payments/:id/void` sets its status to `CANCELLED` and increases the reservation balance again.
