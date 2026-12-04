# Guía de instalación propia

> English: [self-hosting.md](self-hosting.md)

Esta guía explica cómo desplegar Posada en tu propio servidor. La demo pública corre entera en el navegador con datos ficticios; la instalación propia te da almacenamiento persistente, usuarios reales y la API REST.

## 1. Requisitos

- **Node.js 22** (versión fijada en [`.nvmrc`](../.nvmrc); `backend-Hotel/package.json` requiere `node >= 22`) y `npm`.
- **Motor de base de datos**: SQLite (incluido mediante `sqlite3`, por defecto), PostgreSQL o MySQL.
- **Proxy inverso** (como Nginx o Caddy) para servir el frontend compilado de Angular y reenviar `/api` al backend bajo el mismo dominio.
- **OpenSSL** (o una herramienta equivalente) para generar un `JWT_SECRET` seguro.

## 2. Clonar el repositorio

```bash
git clone https://github.com/y0ner/posada.git
cd posada
```

## 3. Configuración del backend (`backend-Hotel`)

Instala las dependencias:

```bash
cd backend-Hotel
npm ci
```

Crea tu archivo de entorno a partir de [`.env.example`](../backend-Hotel/.env.example):

```bash
cp .env.example .env
```

### Referencia de variables de entorno

A continuación se describe cada variable reconocida por `backend-Hotel/src/config/env.ts` y por el script de semilla.

#### Servidor y seguridad

| Variable | Por defecto | Descripción |
| :--- | :--- | :--- |
| `NODE_ENV` | `development` | Entorno de ejecución: `development`, `test` o `production`. Usa `production` en servidor. |
| `PORT` | `4000` | Puerto HTTP donde escucha el servidor Express. |
| `JWT_SECRET` | _(vacío)_ | **Obligatorio.** Secreto para firmar los access tokens JWT (15 minutos). El arranque falla si falta o tiene menos de 32 caracteres. |
| `CORS_ORIGIN` | `http://localhost:4200` | Lista de orígenes permitidos para CORS, separados por coma. En producción pon tu dominio real. |

#### Motor y conexión de base de datos

| Variable | Por defecto | Descripción |
| :--- | :--- | :--- |
| `DB_ENGINE` | `sqlite` | Motor de base de datos: `sqlite`, `postgres` o `mysql`. |
| `DB_STORAGE` | `./data/posada.sqlite` | Ruta del archivo SQLite cuando `DB_ENGINE=sqlite`. `:memory:` es solo para pruebas. |
| `DB_SYNC` | `false` (`.env.example` trae `true`) | Ejecuta `sequelize.sync()` al arrancar. Mantén `false` en producción y gestiona el esquema con `npm run db:migrate`. |
| `DB_LOGGING` | `false` | Muestra las consultas SQL en consola (`true` o `false`). Déjalo en `false` en producción. |
| `POSTGRES_HOST` | `localhost` | Host del servidor PostgreSQL cuando `DB_ENGINE=postgres`. |
| `POSTGRES_PORT` | `5432` | Puerto TCP de PostgreSQL. |
| `POSTGRES_USER` | `postgres` | Usuario de PostgreSQL. |
| `POSTGRES_PASSWORD` | _(vacío)_ | Contraseña de PostgreSQL. |
| `POSTGRES_NAME` | `posada` | Nombre de la base de datos PostgreSQL. |
| `MYSQL_HOST` | `localhost` | Host del servidor MySQL cuando `DB_ENGINE=mysql`. |
| `MYSQL_PORT` | `3306` | Puerto TCP de MySQL. |
| `MYSQL_USER` | `root` | Usuario de MySQL. |
| `MYSQL_PASSWORD` | _(vacío)_ | Contraseña de MySQL. |
| `MYSQL_NAME` | `posada` | Nombre de la base de datos MySQL. |

#### Semilla inicial (`npm run db:seed`)

| Variable | Por defecto | Descripción |
| :--- | :--- | :--- |
| `ADMIN_EMAIL` | _(ninguno)_ | **Obligatorio al sembrar.** Correo electrónico del usuario `admin` inicial. |
| `ADMIN_PASSWORD` | _(ninguno)_ | **Obligatorio al sembrar.** Contraseña del usuario `admin` inicial (mínimo 8 caracteres). |
| `HOTEL_NAME` | `Mi hotel` | Nombre del hotel inicial que se crea si aún no hay ninguno. |
| `SEED_DEMO` | `false` | Si es `true`, añade también el hotel ficticio de la demo ("Hotel Los Almendros"). Mantén `false` para un hotel real. |

### Elegir motor de base de datos

Elige un `DB_ENGINE` en `.env` y configura sus variables de conexión. Mantén siempre `DB_SYNC=false` en producción.

#### Opción A: SQLite (por defecto)

No requiere un servidor externo; la carpeta contenedora se crea automáticamente:

```env
DB_ENGINE=sqlite
DB_STORAGE=./data/posada.sqlite
DB_SYNC=false
```

#### Opción B: PostgreSQL

Crea primero la base de datos y el usuario en PostgreSQL y luego configura:

```env
DB_ENGINE=postgres
DB_SYNC=false
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=posada
POSTGRES_PASSWORD=cambia-esta-contrasena-segura
POSTGRES_NAME=posada
```

#### Opción C: MySQL

Crea primero la base de datos y el usuario en MySQL y luego configura:

```env
DB_ENGINE=mysql
DB_SYNC=false
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=posada
MYSQL_PASSWORD=cambia-esta-contrasena-segura
MYSQL_NAME=posada
```

### Notas de seguridad

- Genera un `JWT_SECRET` largo y aleatorio (mínimo 32 caracteres; se recomienda 48 bytes aleatorios):
  ```bash
  openssl rand -hex 48
  ```
- Configura `CORS_ORIGIN` con el dominio real donde se sirve el frontend (por ejemplo, `https://posada.ejemplo.com`).
- Nunca subas `.env` al repositorio (`.gitignore` ignora `.env` y `.env.*`). Restringe sus permisos con `chmod 600 .env`.
- Elimina o limpia `ADMIN_PASSWORD` después de ejecutar la semilla inicial si no quieres dejar la contraseña en texto plano dentro de `.env`.

### Migraciones, semilla, compilación y arranque

Ejecuta las migraciones, siembra los roles y el administrador inicial, compila TypeScript e inicia el servidor:

```bash
npm run db:migrate
npm run db:seed
npm run build
npm start
```

Si necesitas revertir la última migración aplicada:

```bash
npm run db:migrate:down
```

Comprueba que la API responde `{"status":"ok"}`:

```bash
curl http://127.0.0.1:4000/api/health
```

Ejecuta `npm start` bajo un gestor de procesos como `systemd` para que se reinicie automáticamente tras reinicios del servidor.

## 4. Compilación del frontend y proxy inverso (`frontend-Hotel`)

En `frontend-Hotel/src/environments/environment.production.ts`, `apiUrl` apunta a `/api`. Al usar una ruta relativa, sirve los archivos estáticos compilados y pasa `/api` al backend Express detrás del mismo dominio.

Instala las dependencias y compila el paquete de producción:

```bash
cd ../frontend-Hotel
npm ci
npx ng build
```

Los archivos estáticos de producción se generan en `frontend-Hotel/dist/frontend-Hotel/browser`.

Si quieres compilar la demo autónoma que corre solo en el navegador (sin backend):

```bash
npx ng build --configuration demo
```

Para regenerar primero `frontend-Hotel/src/app/demo/semilla.json` desde el backend, ejecuta `npm run demo:export` dentro de `backend-Hotel/`.

### Ejemplo corto de Nginx

Sirve el contenido de `dist/` y reenvía `/api` al backend en el puerto `4000`:

```nginx
server {
    listen 80;
    server_name posada.ejemplo.com;

    root /ruta/a/posada/frontend-Hotel/dist/frontend-Hotel/browser;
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

Habilita HTTPS (por ejemplo con Certbot / Let's Encrypt) y asegúrate de que `CORS_ORIGIN` en `backend-Hotel/.env` coincida con `https://posada.ejemplo.com`.

## 5. Copias de seguridad

Haz copias de seguridad de la base de datos con regularidad y antes de cualquier actualización.

- **SQLite** (usa el comando en línea `.backup` o detén el backend antes de copiar el archivo):
  ```bash
  sqlite3 ./data/posada.sqlite ".backup ./posada-respaldo.sqlite"
  ```
- **PostgreSQL**:
  ```bash
  pg_dump -h localhost -U posada -Fc posada > posada-respaldo.dump
  ```
- **MySQL**:
  ```bash
  mysqldump -h localhost -u posada -p --single-transaction posada > posada-respaldo.sql
  ```

## 6. Actualizar a una versión nueva

1. Haz una copia de seguridad de la base de datos.
2. Descarga los cambios nuevos del repositorio:
   ```bash
   git pull
   ```
3. Actualiza dependencias, aplica las migraciones nuevas y recompila el backend:
   ```bash
   cd backend-Hotel
   npm ci
   npm run db:migrate
   npm run build
   ```
4. Recompila el frontend:
   ```bash
   cd ../frontend-Hotel
   npm ci
   npx ng build
   ```
5. Reinicia el servicio del backend y recarga Nginx si hubo cambios de configuración.
