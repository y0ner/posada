# Manual de sistemas

Manual técnico para quien instala, configura y mantiene **Posada** (v1.0.0). Complementa a la [guía de instalación propia](self-hosting.es.md), la [documentación de arquitectura](architecture.md) y el [contrato de la API](api.md) con la referencia operativa del sistema.

---

## 1. Visión general

Posada separa el cliente Angular 20 (`frontend-Hotel/`) de la API REST en Express 5 y Sequelize (`backend-Hotel/`). Puede ejecutarse en modo servidor con base de datos persistente o compilarse en modo demo autónomo en el navegador, manteniendo en ambos casos el mismo contrato descrito en [docs/api.md](api.md).

```mermaid
flowchart LR
    NAV["Navegador"] --> ANG["Frontend Angular 20"]

    subgraph Servidor["Modo servidor"]
        AUTHINT["authInterceptor"] --> API["API Express 5 (/api)"]
        API --> SEQ["Sequelize ORM"]
        SEQ --> DB["SQLite / PostgreSQL / MySQL"]
    end

    subgraph Demo["Modo demo"]
        DEMOINT["demoInterceptor"] --> ROUTER["API simulada en el navegador"]
        ROUTER <--> LS["localStorage (posada-demo-v1)"]
    end

    ANG -->|environment.demo = false| AUTHINT
    ANG -->|environment.demo = true| DEMOINT
```

- **Requisitos base:** Node.js >= 22 (fijado en [`.nvmrc`](../.nvmrc)), `npm`, motor de base de datos (SQLite incluido con `sqlite3`, PostgreSQL o MySQL) y un proxy inverso (Nginx o Caddy) en producción.
- **Detalle por capas, modelo de datos (16 tablas) y ciclo de vida de reservas:** consulta [docs/architecture.md](architecture.md).
- **Paso a paso de despliegue inicial y actualización:** consulta [docs/self-hosting.es.md](self-hosting.es.md).

---

## 2. Variables de entorno

Las variables del backend se leen desde `backend-Hotel/.env` (cuando `NODE_ENV !== "test"`) mediante `dotenv` y se validan al inicio en [`backend-Hotel/src/config/env.ts`](../backend-Hotel/src/config/env.ts). La plantilla base está en [`backend-Hotel/.env.example`](../backend-Hotel/.env.example).

### Servidor, seguridad y CORS

| Variable | Obligatoria | Valor por defecto | Efecto |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | No | `development` | Define el entorno (`development`, `test` o `production`). Fuera de `test` carga `.env`, activa logs HTTP con `morgan("dev")` y registra errores `500` en consola. |
| `PORT` | No | `4000` | Puerto HTTP donde escucha el servidor Express (entero entre `1` y `65535`). |
| `JWT_SECRET` | **Sí** (al arrancar) | _(vacío)_ | Secreto para firmar y verificar los access tokens JWT. `validarEntornoDeArranque()` aborta el arranque si falta o tiene menos de 32 caracteres. |
| `CORS_ORIGIN` | No | `http://localhost:4200` | Lista de orígenes permitidos por CORS separados por coma. Se exige al menos un origen no vacío. |

### Base de datos

| Variable | Obligatoria | Valor por defecto | Efecto |
| :--- | :--- | :--- | :--- |
| `DB_ENGINE` | No | `sqlite` | Motor utilizado por Sequelize: `sqlite`, `postgres` o `mysql`. |
| `DB_STORAGE` | No | `./data/posada.sqlite` | Ruta del archivo SQLite cuando `DB_ENGINE=sqlite` (el directorio padre se crea automáticamente; `:memory:` es solo para pruebas). |
| `DB_SYNC` | No | `false` (`true` en `.env.example`) | Si es `true`, ejecuta `sequelize.sync()` al iniciar. En producción debe permanecer en `false` y el esquema se gestiona con migraciones. |
| `DB_LOGGING` | No | `false` | Si es `true`, imprime cada consulta SQL de Sequelize por consola. |
| `POSTGRES_HOST` | No | `localhost` | Host del servidor PostgreSQL cuando `DB_ENGINE=postgres`. |
| `POSTGRES_PORT` | No | `5432` | Puerto TCP de PostgreSQL. |
| `POSTGRES_USER` | No | `postgres` | Usuario de conexión a PostgreSQL. |
| `POSTGRES_PASSWORD` | No | _(vacío)_ | Contraseña de conexión a PostgreSQL. |
| `POSTGRES_NAME` | No | `posada` | Nombre de la base de datos en PostgreSQL. |
| `MYSQL_HOST` | No | `localhost` | Host del servidor MySQL cuando `DB_ENGINE=mysql`. |
| `MYSQL_PORT` | No | `3306` | Puerto TCP de MySQL. |
| `MYSQL_USER` | No | `root` | Usuario de conexión a MySQL. |
| `MYSQL_PASSWORD` | No | _(vacío)_ | Contraseña de conexión a MySQL. |
| `MYSQL_NAME` | No | `posada` | Nombre de la base de datos en MySQL. |

### Semilla inicial (`npm run db:seed`)

Estas variables solo se consultan al ejecutar `backend-Hotel/src/scripts/sembrar.ts` y `backend-Hotel/src/database/semilla/base.ts`:

| Variable | Obligatoria | Valor por defecto | Efecto |
| :--- | :--- | :--- | :--- |
| `ADMIN_EMAIL` | **Sí** (al sembrar) | _(ninguno)_ | Correo electrónico del usuario `admin` inicial (validado con formato de email y normalizado a minúsculas). |
| `ADMIN_PASSWORD` | **Sí** (al sembrar) | _(ninguno)_ | Contraseña del usuario `admin` inicial (mínimo 8 caracteres; se guarda con hash `bcryptjs`). |
| `HOTEL_NAME` | No | `Mi hotel` | Nombre del hotel inicial creado si todavía no existe ningún registro en `hotels`. |
| `SEED_DEMO` | No | `false` | Si es `"true"`, además de la semilla base carga el hotel ficticio de demostración ("Hotel Los Almendros"). |

---

## 3. Base de datos

### Motores soportados

[`backend-Hotel/src/database/db.ts`](../backend-Hotel/src/database/db.ts) configura Sequelize según `DB_ENGINE`:

- **SQLite (`sqlite`):** motor por defecto mediante `sqlite3`. Crea automáticamente la carpeta contenedora de `DB_STORAGE` si no usa `:memory:`.
- **PostgreSQL (`postgres`):** usa `pg` y `pg-hstore` con pool de conexiones (`max: 5`, `min: 0`, `acquire: 30000`, `idle: 10000`).
- **MySQL (`mysql`):** usa `mysql2` con los mismos parámetros de pool.

### Migraciones

Las migraciones usan `Umzug` (`SequelizeStorage`, tabla `SequelizeMeta`) sobre el directorio `backend-Hotel/src/database/migrations/` (esquema inicial en `0001-esquema-inicial.ts` con las 16 tablas del sistema). Desde `backend-Hotel/`:

```bash
# Aplicar todas las migraciones pendientes
npm run db:migrate

# Revertir la última migración aplicada
npm run db:migrate:down
```

Mantén `DB_SYNC=false` en entornos desplegados para evitar cambios implícitos fuera de `db:migrate`.

### Semilla

La semilla es idempotente respecto a los roles base (`admin` y `recepcion`), al primer hotel y al correo indicado en `ADMIN_EMAIL`. Desde `backend-Hotel/`:

```bash
npm run db:seed
```

Requiere `ADMIN_EMAIL` y `ADMIN_PASSWORD` definidos en el entorno o en `.env`. Si `SEED_DEMO=true`, añade también los datos ficticios de demostración. Después de ejecutarla en producción, es recomendable retirar `ADMIN_PASSWORD` de `.env`.

### Respaldo y restauración

Realiza respaldos antes de aplicar migraciones o actualizar de versión.

- **SQLite:**
  ```bash
  # Respaldo en caliente consistente
  sqlite3 ./data/posada.sqlite ".backup ./posada-respaldo.sqlite"

  # Restauración (detener primero el proceso del backend)
  sqlite3 ./data/posada.sqlite ".restore ./posada-respaldo.sqlite"
  ```
- **PostgreSQL:**
  ```bash
  # Respaldo en formato custom comprimido
  pg_dump -h localhost -U posada -Fc posada > posada-respaldo.dump

  # Restauración sobre una base existente
  pg_restore -h localhost -U posada -d posada --clean --if-exists posada-respaldo.dump
  ```
- **MySQL:**
  ```bash
  # Respaldo consistente sin bloquear lecturas en InnoDB
  mysqldump -h localhost -u posada -p --single-transaction posada > posada-respaldo.sql

  # Restauración
  mysql -h localhost -u posada -p posada < posada-respaldo.sql
  ```

---

## 4. Seguridad

- **Tokens JWT y refresh rotativo (`src/auth/tokens.ts`):**
  - El `accessToken` expira a los **15 minutos** (`ACCESS_TOKEN_EXPIRY = "15m"`).
  - El `refreshToken` es un valor aleatorio de 48 bytes en hexadecimal con vigencia de **7 días**, almacenado en la tabla `refresh_tokens` como hash SHA-256 (`is_valid = true`).
  - `POST /api/auth/refresh` ejecuta una transacción que marca como inválido el refresh token usado (`is_valid = false`) y emite un par nuevo. `POST /api/auth/logout` revoca el refresh token recibido.
- **Permisos por rol en código (`src/auth/permisos.ts`):**
  - No existe tabla de permisos en la base de datos. `authMiddleware` (`src/middleware/auth.ts`) verifica que usuario y roles estén `ACTIVE`, resuelve `req.user` y consulta la tabla `PERMISOS` (`"<MÉTODO> <ruta Express>"`) mediante `puedeAcceder()`.
  - Los roles disponibles son `admin` y `recepcion`. El alcance por hotel se aplica en controladores y servicios con `hotelActivo()` y `puedeVerHotel()` (`src/http/sesion.ts`).
- **Límite de intentos de login (`src/routes/authorization/auth.ts`):**
  - `POST /api/auth/login` usa `express-rate-limit` con ventana de **15 minutos** y máximo **10 peticiones** por IP; al superarse responde `429` (`{ "error": "Demasiados intentos, espera unos minutos" }`).
- **Cabeceras, CORS y tamaño de cuerpo (`src/app.ts` y `src/middleware/errores.ts`):**
  - `helmet()` añade cabeceras de seguridad HTTP estándar.
  - `cors({ origin: env.CORS_ORIGIN })` restringe los orígenes aceptados.
  - `express.json({ limit: "100kb" })` rechaza peticiones JSON mayores a **100 kB** con código HTTP `413`.
  - El manejador central de errores nunca expone `error.message` en respuestas `500` ni serializa contraseñas (`User` excluye `password` por defecto y solo lo habilita en `scope("conPassword")` durante el login).

### Respuesta ante filtración de `JWT_SECRET`

1. Genera un secreto nuevo de al menos 32 caracteres:
   ```bash
   openssl rand -hex 48
   ```
2. Reemplaza `JWT_SECRET` en `backend-Hotel/.env` y reinicia el servicio del backend. Al reiniciar con el nuevo secreto, todos los access tokens activos quedan invalidados de inmediato (`401`).
3. Revoca todos los refresh tokens vigentes en la base de datos para obligar a todos los usuarios a volver a iniciar sesión (de otro modo, un cliente con un refresh token vigente podría obtener un nuevo access token firmado con el secreto nuevo):
   ```sql
   UPDATE refresh_tokens SET is_valid = 0 WHERE is_valid = 1;
   ```
   En PostgreSQL, si la columna es booleana:
   ```sql
   UPDATE refresh_tokens SET is_valid = FALSE WHERE is_valid = TRUE;
   ```
4. Revisa las cuentas en `users` y los logs del proxy inverso en busca de accesos inesperados. Para reportar vulnerabilidades en el proyecto, consulta [SECURITY.md](../SECURITY.md).

---

## 5. Frontend y despliegue bajo el mismo dominio

### Entornos y configuraciones de compilación

El frontend (`frontend-Hotel/`) define tres archivos de entorno en `frontend-Hotel/src/environments/`:

| Archivo | `production` | `demo` | `apiUrl` | Uso |
| :--- | :--- | :--- | :--- | :--- |
| `environment.ts` | `false` | `false` | `http://localhost:4000/api` | Desarrollo local contra el backend en el puerto `4000`. |
| `environment.production.ts` | `true` | `false` | `/api` | Producción detrás de proxy inverso en el mismo dominio. |
| `environment.demo.ts` | `true` | `true` | `/api` | Demo autónoma en el navegador con `demoInterceptor`. |

En [`frontend-Hotel/angular.json`](../frontend-Hotel/angular.json), el objetivo `build` define las configuraciones `production` (por defecto), `demo` y `development` (esta última sin optimización y con `sourceMap: true`). Comandos desde `frontend-Hotel/`:

```bash
# Servidor de desarrollo local (puerto 4200, configuración development)
npm start

# Compilación de producción (usa environment.production.ts)
npm run build

# Compilación continua en desarrollo
npm run watch

# Compilación de la demo autónoma (usa environment.demo.ts)
npx ng build --configuration demo
```

Los artefactos estáticos se generan en `frontend-Hotel/dist/frontend-Hotel/browser`.

### Proxy inverso bajo el mismo dominio que `/api`

Al compilar con `production`, `apiUrl` es la ruta relativa `/api`. Esto permite que Nginx o Caddy sirva la aplicación Angular desde `/` (con fallback de rutas SPA a `/index.html`) y reenvíe `/api/` al backend Express (`http://127.0.0.1:4000`) bajo el mismo esquema y dominio. El bloque completo de configuración de Nginx y TLS está documentado en [docs/self-hosting.es.md](self-hosting.es.md).

---

## 6. Modo demo

Cuando se compila con `--configuration demo` (`environment.demo === true`), Posada funciona íntegramente en el navegador sin servidor backend:

- **Interceptación HTTP:** [`demoInterceptor`](../frontend-Hotel/src/app/core/demo/demo.interceptor.ts) captura toda petición dirigida a `environment.apiUrl` (`/api/*`), aplica una latencia simulada de 120 a 250 ms y la despacha en el enrutador local ([`frontend-Hotel/src/app/core/demo/README.md`](../frontend-Hotel/src/app/core/demo/README.md)) con las mismas validaciones, cálculos y códigos HTTP del backend.
- **Almacenamiento y reinicio:** [`almacen.ts`](../frontend-Hotel/src/app/core/demo/almacen.ts) guarda el estado completo en `localStorage` bajo la clave **`posada-demo-v1`** (junto con `auth_access_token`, `auth_refresh_token`, `auth_user` y `current_hotel` para la sesión). Si el contenido está corrupto o `localStorage` falla, se reconstruye desde la semilla inicial. La acción "Reiniciar demo" (`REINICIO_DEMO`) limpia los datos almacenados y vuelve a hidratar desde `semilla.json`.
- **Corrimiento de fechas:** al hidratar la semilla por primera vez, `almacen.ts` calcula la diferencia en días entre `reference_date` de `semilla.json` y el día actual del visitante, y desplaza todas las fechas (`YYYY-MM-DD` e ISO 8601, sin alterar campos de texto como `name`, `document` o `email`) para que las reservas, llegadas y salidas siempre correspondan al día presente.
- **Regenerar la semilla:** desde `backend-Hotel/`, ejecuta:
  ```bash
  npm run demo:export
  ```
  El script `src/scripts/exportar-demo.ts` genera datos ficticios deterministas con `construirDemo()`, valida su consistencia con `validarConsistenciaDemo()` y sobreescribe `frontend-Hotel/src/app/demo/semilla.json`.

---

## 7. Pruebas y verificación

### Backend (`backend-Hotel/`)

```bash
# Suite completa con Vitest + Supertest (usa SQLite en memoria)
npm test

# Un archivo de prueba específico
npx vitest run tests/http/reservas.test.ts

# Verificación de tipos TypeScript sin emitir archivos
npm run typecheck

# Compilación a JavaScript en dist/
npm run build
```

### Frontend (`frontend-Hotel/`)

```bash
# Pruebas unitarias con Jasmine + Karma
npm test

# Verificación del paquete de producción y del paquete demo
npm run build
npx ng build --configuration demo
```

---

## 8. Solución de problemas comunes

| Síntoma | Causa probable | Cómo resolverlo |
| :--- | :--- | :--- |
| **HTTP `409` al crear o editar una reserva** | Conflicto de ocupación en `[start_date, end_date)` con otra reserva en estado `PENDING`, `CONFIRMED` o `CHECKED_IN`, habitación inactiva o con `available = false`, o intento de `check-out` con `balance > 0` / `cancel` con pagos `ACTIVE`. | Revisa las reservas de esa habitación en el rango (el día de salida sí puede coincidir con la llegada siguiente). Para hacer `check-out`, registra primero el pago del saldo pendiente; para cancelar, anula los pagos activos mediante `POST /api/payments/:id/void`. |
| **HTTP `409` al guardar temporada, tarifa, habitación o cliente** | Solape entre temporadas `ACTIVE` del mismo hotel (fechas inclusivas), tarifa duplicada para el mismo par `(season_id, roomtype_id)`, número de habitación duplicado en el hotel o documento de cliente repetido en el hotel. | Ajusta el rango de fechas de la temporada o desactiva la anterior; edita la tarifa existente en vez de crear otra; o utiliza un número de habitación / documento único dentro del hotel. |
| **HTTP `401` tras suspender o dormir el equipo** | El access token JWT expira a los 15 minutos. Al reanudar el equipo, `authInterceptor` intenta renovarlo con `POST /api/auth/refresh`; si el refresh token ya venció (7 días), fue revocado o la red aún no estaba disponible durante la renovación, limpia la sesión y redirige a `/login`. | Inicia sesión nuevamente. En el servidor, comprueba también que el reloj del sistema esté sincronizado por NTP para evitar desvíos en la expiración (`exp`) de los JWT. |
| **Error de CORS en el navegador** | `CORS_ORIGIN` en `backend-Hotel/.env` no coincide exactamente con el esquema, dominio y puerto desde donde se carga el frontend (por ejemplo `http://localhost:4200` vs `http://127.0.0.1:4200`, o barra final sobrante). | Corrige `CORS_ORIGIN` en `.env` (lista separada por comas, sin barra final) y reinicia el backend. En producción bajo un mismo dominio con Nginx (`apiUrl: '/api'`), evita peticiones cruzadas enviando todo por el mismo origen HTTPS. |
| **Puerto ocupado al iniciar backend o frontend** | Otro proceso o una instancia previa de Posada ya está escuchando en `PORT` (por defecto `4000`) o en el puerto `4200` de `ng serve`. | Identifica el proceso con `ss -tulpn \| grep 4000` (o `lsof -i :4000`), detén la instancia anterior o cambia `PORT` en `backend-Hotel/.env` (actualizando también `proxy_pass` en Nginx o `environment.ts` si corresponde). En frontend puedes usar `npx ng serve --port 4300`. |
