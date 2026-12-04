# Self-Hosting Guide

> Español: [self-hosting.es.md](self-hosting.es.md)

This guide explains how to deploy Posada on your own server. The public browser-only demo runs entirely on synthetic local data; self-hosting gives you persistent storage, real user accounts, and the REST API.

## 1. Requirements

- **Node.js 22** (exact version pinned in [`.nvmrc`](../.nvmrc); `backend-Hotel/package.json` requires `node >= 22`) and `npm`.
- **Database engine**: SQLite (bundled via `sqlite3`, default), PostgreSQL, or MySQL.
- **Reverse proxy** (such as Nginx or Caddy) to serve the compiled Angular frontend and forward `/api` requests to the backend on the same origin.
- **OpenSSL** (or an equivalent generator) to create a secure `JWT_SECRET`.

## 2. Clone the Repository

```bash
git clone https://github.com/y0ner/posada.git
cd posada
```

## 3. Backend Configuration (`backend-Hotel`)

Install production and build dependencies:

```bash
cd backend-Hotel
npm ci
```

Create your environment file from [`.env.example`](../backend-Hotel/.env.example):

```bash
cp .env.example .env
```

### Environment Variables Reference

Every variable recognized by `backend-Hotel/src/config/env.ts` and the seeding script is listed below.

#### Server and Security

| Variable | Default | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | `development` | Execution mode: `development`, `test`, or `production`. Set to `production` on a server. |
| `PORT` | `4000` | HTTP port where the Express server listens. |
| `JWT_SECRET` | _(empty)_ | **Required.** Secret used to sign 15-minute JWT access tokens. Startup fails if missing or shorter than 32 characters. |
| `CORS_ORIGIN` | `http://localhost:4200` | Comma-separated list of allowed origins for CORS. Set this to your public domain in production. |

#### Database Engine and Connection

| Variable | Default | Description |
| :--- | :--- | :--- |
| `DB_ENGINE` | `sqlite` | Database dialect: `sqlite`, `postgres`, or `mysql`. |
| `DB_STORAGE` | `./data/posada.sqlite` | SQLite file path when `DB_ENGINE=sqlite`. `:memory:` is only for tests. |
| `DB_SYNC` | `false` (`.env.example` sets `true`) | Runs `sequelize.sync()` on startup. Keep `false` in production and manage schema changes with `npm run db:migrate`. |
| `DB_LOGGING` | `false` | Prints SQL queries to stdout (`true` or `false`). Leave `false` in production. |
| `POSTGRES_HOST` | `localhost` | PostgreSQL server hostname when `DB_ENGINE=postgres`. |
| `POSTGRES_PORT` | `5432` | PostgreSQL TCP port. |
| `POSTGRES_USER` | `postgres` | PostgreSQL username. |
| `POSTGRES_PASSWORD` | _(empty)_ | PostgreSQL password. |
| `POSTGRES_NAME` | `posada` | PostgreSQL database name. |
| `MYSQL_HOST` | `localhost` | MySQL server hostname when `DB_ENGINE=mysql`. |
| `MYSQL_PORT` | `3306` | MySQL TCP port. |
| `MYSQL_USER` | `root` | MySQL username. |
| `MYSQL_PASSWORD` | _(empty)_ | MySQL password. |
| `MYSQL_NAME` | `posada` | MySQL database name. |

#### Initial Seeding (`npm run db:seed`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `ADMIN_EMAIL` | _(none)_ | **Required when seeding.** Email address for the initial `admin` user. |
| `ADMIN_PASSWORD` | _(none)_ | **Required when seeding.** Password for the initial `admin` user (minimum 8 characters). |
| `HOTEL_NAME` | `Mi hotel` | Name of the initial hotel created if no hotels exist yet. |
| `SEED_DEMO` | `false` | When `true`, also inserts the fictitious demo hotel ("Hotel Los Almendros"). Keep `false` for real hotel operations. |

### Choosing a Database Engine

Select one `DB_ENGINE` in `.env` and configure its connection variables. Always keep `DB_SYNC=false` in production.

#### Option A: SQLite (Default)

No external database server is required; the parent directory is created automatically:

```env
DB_ENGINE=sqlite
DB_STORAGE=./data/posada.sqlite
DB_SYNC=false
```

#### Option B: PostgreSQL

Create the database and user in PostgreSQL first, then configure:

```env
DB_ENGINE=postgres
DB_SYNC=false
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=posada
POSTGRES_PASSWORD=replace-with-strong-password
POSTGRES_NAME=posada
```

#### Option C: MySQL

Create the database and user in MySQL first, then configure:

```env
DB_ENGINE=mysql
DB_SYNC=false
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=posada
MYSQL_PASSWORD=replace-with-strong-password
MYSQL_NAME=posada
```

### Security Notes

- Generate a long random `JWT_SECRET` (at least 32 characters; 48 random bytes recommended):
  ```bash
  openssl rand -hex 48
  ```
- Set `CORS_ORIGIN` to the exact domain serving the frontend (for example, `https://posada.example.com`).
- Never commit `.env` to version control (`.gitignore` excludes `.env` and `.env.*`). Restrict file permissions with `chmod 600 .env`.
- Remove or clear `ADMIN_PASSWORD` after running the initial seed if you do not want the plain password stored in `.env`.

### Database Migrations, Seed, Build, and Start

Run the schema migrations, seed the initial roles and administrator account, compile TypeScript, and start the server:

```bash
npm run db:migrate
npm run db:seed
npm run build
npm start
```

If you need to roll back the latest migration:

```bash
npm run db:migrate:down
```

Verify the API responds with `{"status":"ok"}`:

```bash
curl http://127.0.0.1:4000/api/health
```

Run `npm start` under a process manager such as `systemd` so it restarts automatically after reboots.

## 4. Frontend Build and Reverse Proxy (`frontend-Hotel`)

In `frontend-Hotel/src/environments/environment.production.ts`, `apiUrl` is set to `/api`. Because it uses a relative path, serve the compiled frontend and proxy `/api` to the Express backend under the same domain.

Install dependencies and build the production bundle:

```bash
cd ../frontend-Hotel
npm ci
npx ng build
```

The production static files are generated under `frontend-Hotel/dist/frontend-Hotel/browser`.

If you want to build the standalone browser-only demo (without a backend server):

```bash
npx ng build --configuration demo
```

To regenerate `frontend-Hotel/src/app/demo/semilla.json` from the backend first, run `npm run demo:export` inside `backend-Hotel/`.

### Example Nginx Configuration

Serve the `dist/` output and proxy `/api` requests to the backend running on port `4000`:

```nginx
server {
    listen 80;
    server_name posada.example.com;

    root /path/to/posada/frontend-Hotel/dist/frontend-Hotel/browser;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Enable HTTPS (for example via Certbot / Let's Encrypt) and make sure `CORS_ORIGIN` in `backend-Hotel/.env` matches `https://posada.example.com`.

## 5. Backups

Back up your database regularly before upgrades or maintenance.

- **SQLite** (use the online `.backup` command or stop the backend before copying the file):
  ```bash
  sqlite3 ./data/posada.sqlite ".backup ./posada-backup.sqlite"
  ```
- **PostgreSQL**:
  ```bash
  pg_dump -h localhost -U posada -Fc posada > posada-backup.dump
  ```
- **MySQL**:
  ```bash
  mysqldump -h localhost -u posada -p --single-transaction posada > posada-backup.sql
  ```

## 6. Upgrading to a New Version

1. Back up the database.
2. Pull the latest changes from the repository:
   ```bash
   git pull
   ```
3. Update dependencies, apply new migrations, and rebuild the backend:
   ```bash
   cd backend-Hotel
   npm ci
   npm run db:migrate
   npm run build
   ```
4. Rebuild the frontend:
   ```bash
   cd ../frontend-Hotel
   npm ci
   npx ng build
   ```
5. Restart the backend service and reload Nginx if configuration changed.
