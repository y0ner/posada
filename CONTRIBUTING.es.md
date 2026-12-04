# Guía para contribuir a Posada

> English: [CONTRIBUTING.md](CONTRIBUTING.md)

Gracias por colaborar con Posada. Lee [docs/api.md](docs/api.md) antes de modificar rutas de la API, reglas de negocio o modelos de datos.

## 1. Preparar el entorno local

1. **Node.js 22**: usa la versión fijada en [`.nvmrc`](.nvmrc) (`backend-Hotel/package.json` requiere `node >= 22`).
2. **Instalar dependencias** en ambos subproyectos:
   ```bash
   cd backend-Hotel && npm ci
   cd ../frontend-Hotel && npm ci
   ```
3. **Configurar el entorno del backend**:
   ```bash
   cd ../backend-Hotel
   cp .env.example .env
   ```
   Define `JWT_SECRET` en `backend-Hotel/.env` con una cadena aleatoria de al menos 32 caracteres (por ejemplo con `openssl rand -hex 32`), y define `ADMIN_EMAIL` / `ADMIN_PASSWORD` antes de ejecutar la semilla.
4. **Inicializar la base SQLite local** (`DB_ENGINE=sqlite` y `DB_STORAGE=./data/posada.sqlite` por defecto):
   ```bash
   npm run db:migrate
   SEED_DEMO=true npm run db:seed
   ```
5. **Levantar los servidores de desarrollo** en terminales separadas:
   - Backend (`backend-Hotel/`): `npm run dev` (Express en el puerto `4000`)
   - Frontend (`frontend-Hotel/`): `npm start` (`ng serve` en el puerto `4200`)
   - Para compilar la demo autónoma del navegador sin backend (`frontend-Hotel/`): `npx ng build --configuration demo` (semilla exportada con `npm run demo:export` en `backend-Hotel/`).

## 2. Estructura del repositorio

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/          # Plantillas para reportes de error y mejoras
│   ├── workflows/ci.yml         # Validaciones de CI para backend y frontend
│   └── pull_request_template.md # Lista de verificación obligatoria para PR
├── backend-Hotel/
│   ├── src/
│   │   ├── auth/                # Tokens JWT, rotación de refresh y tabla PERMISOS
│   │   ├── config/              # Configuración de entorno validada con Zod
│   │   ├── controllers/         # Controladores HTTP
│   │   ├── database/            # Conexión Sequelize, migraciones y semillas
│   │   ├── domain/              # Lógica de negocio pura (precios, solapes, saldos)
│   │   ├── http/                # HttpError, validar(), utilidades de sesión
│   │   ├── middleware/          # authMiddleware y manejador central de errores
│   │   ├── models/              # Modelos Sequelize y asociaciones
│   │   ├── routes/              # Definición de rutas Express
│   │   ├── scripts/             # Scripts de migración, semilla y exportación demo
│   │   └── services/            # Consultas transaccionales y serialización
│   └── tests/                   # Pruebas unitarias Vitest y HTTP con Supertest
├── frontend-Hotel/
│   ├── src/app/
│   │   ├── core/                # Interceptores HTTP de autenticación y demo
│   │   ├── demo/                # Semilla de la demo en navegador (semilla.json)
│   │   ├── guards/              # Guards de rutas
│   │   ├── models/              # Interfaces TypeScript
│   │   ├── services/            # Servicios HTTP hacia la API
│   │   └── components/          # Componentes standalone de Angular
│   └── src/environments/        # Configuraciones de desarrollo, producción y demo
└── docs/
    ├── api.md                   # Contrato fuente de verdad de rutas y reglas
    ├── architecture.md          # Diagramas de capas, modelo de datos y estados
    └── self-hosting.es.md       # Guías de instalación propia (EN / ES)
```

## 3. Cómo correr las pruebas y qué ejecuta la CI

### Verificación local

Desde `backend-Hotel/`:

```bash
npm run typecheck
npm test
npm run build
```

Desde `frontend-Hotel/`:

```bash
npx ng build
npx ng test --watch=false
```

### Integración continua (`.github/workflows/ci.yml`)

Cada `pull_request` y cada push a `main` o `dev` ejecuta dos trabajos en `ubuntu-latest` con Node `22`:

- **`backend`**: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`
- **`frontend`**: `npm ci`, `npx ng build`, `npx ng test --watch=false --browsers=ChromeHeadless`

Asegúrate de que todas las comprobaciones pasen antes de pedir revisión.

## 4. Convenciones y Pull Requests

- **Ramas**: usa `feat/<tema>`, `fix/<tema>` o `docs/<tema>`.
- **Mensajes de commit**: usa commits convencionales en español, por ejemplo `feat(reservas): calcula saldo al registrar pago`, `fix(auth): valida longitud de JWT_SECRET` o `docs(api): aclara filtro de temporadas`.
- **Pull requests**: abre los PR contra `dev` (nunca directo contra `main`) y completa [`.github/pull_request_template.md`](.github/pull_request_template.md).
- **Estilo de código**: sangría de 2 espacios; comillas dobles en `backend-Hotel/` y comillas simples en `frontend-Hotel/`. Mantén TypeScript `strict` limpio, valida todas las entradas con `zod` usando `validar(...)`, lanza `HttpError` en vez de armar respuestas de error manuales, nunca expongas `error.message` ni hashes de contraseñas, y actualiza [docs/api.md](docs/api.md) en el mismo PR si cambia algún endpoint o regla.
- **Licencia**: toda contribución se publica bajo la licencia MIT ([LICENSE](LICENSE)).

## 5. Reglas de negocio que no se rompen

Todo cambio debe respetar las invariantes descritas en [docs/api.md](docs/api.md):

1. **Sin dobles reservas**: las estancias usan intervalos semiabiertos `[start_date, end_date)` en reservas `PENDING`, `CONFIRMED` y `CHECKED_IN` para que el día de salida pueda ser el de llegada de otro huésped, y los huéspedes no pueden superar `min(room.capacity, roomtype.max_people)`.
2. **Precio por noche calculado en el servidor**: cada noche toma la tarifa activa de la temporada activa más reciente (`start_date <= noche <= end_date`) para el tipo de habitación, o en su defecto `base_price * price_multiplier` o `base_price`.
3. **Saldos derivados**: `PAID` es un `payment_status` calculado (`UNPAID`, `PARTIAL`, `PAID`), nunca un estado de reserva; `services_amount`, `total_amount`, `paid_amount` y `balance` se calculan con servicios activos (`unit_price` congelado) y pagos activos en `DECIMAL(12,2)`.
4. **Transiciones y bloqueos financieros**: las reservas avanzan `PENDING -> CONFIRMED -> CHECKED_IN -> CHECKED_OUT` (o `CANCELLED` desde `PENDING`/`CONFIRMED` solo sin pagos activos); el check-out exige `CHECKED_IN` y `balance <= 0`, y ningún pago puede superar el `balance` ni aplicarse a una reserva cancelada.
5. **Aislamiento por hotel y borrado lógico**: los usuarios que no son `admin` solo operan sobre su `hotel_id` (otros hoteles devuelven `404`), `DELETE` realiza borrado lógico (`status = 'INACTIVE'`, `204`), y el catálogo impide habitaciones o documentos repetidos por hotel, temporadas solapadas y más de una tarifa activa por `(season_id, roomtype_id)`.

Consulta [docs/api.md](docs/api.md) para ver el contrato completo de la API y todas las reglas de negocio.
