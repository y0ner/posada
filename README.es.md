<div align="center">
  <img src="docs/assets/icono.svg" alt="Icono de Posada" width="96" />
  <h2>Posada</h2>
  <h4>Software de recepción para hoteles independientes: llegadas y salidas del día, tarifas por temporada noche a noche, disponibilidad sin dobles reservas y saldo siempre visible.</h4>
  <p><a href="https://posada-hotel.vercel.app/demo/"><strong>Probar la demo en vivo</strong></a></p>
  <p>
    <a href="https://github.com/y0ner/posada/releases/latest"><img src="https://img.shields.io/github/v/release/y0ner/posada?label=Release" alt="Versión" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/y0ner/posada" alt="Licencia: MIT" /></a>
  </p>
  <p><a href="README.md">English</a> · Español</p>
  <p>
    <a href="#capturas">Capturas</a> &bull;
    <a href="#funciones">Funciones</a> &bull;
    <a href="#demo-en-vivo">Demo en vivo</a> &bull;
    <a href="#tecnologías">Tecnologías</a> &bull;
    <a href="#ejecución-local">Ejecución local</a> &bull;
    <a href="#estructura-del-proyecto">Estructura del proyecto</a> &bull;
    <a href="#documentación">Documentación</a> &bull;
    <a href="#contribuir">Contribuir</a> &bull;
    <a href="#seguridad">Seguridad</a> &bull;
    <a href="#licencia">Licencia</a>
  </p>
  <p>
    <a href="https://posada-hotel.vercel.app">Sitio web</a> ·
    <a href="https://github.com/y0ner/posada/releases">Versiones</a> ·
    <a href="CHANGELOG.md">Historial de cambios</a>
  </p>
  <p>Versión actual: <strong>1.0.0</strong> &mdash; <a href="CHANGELOG.md">notas de la versión</a></p>
</div>

---

## Capturas

<table align="center">
  <tr>
    <td><img src="docs/screenshots/desktop/hoy.png" width="410" alt="Vista Hoy en escritorio: tablero de llaves por piso, resumen de ocupación e ingresos, llegadas, alertas de saldo pendiente y huéspedes en casa" /></td>
    <td><img src="docs/screenshots/desktop/reservas.png" width="410" alt="Vista Reservas en escritorio: cuadro de ocupación de 14 días por habitación y temporada con búsqueda y filtro por estado" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/desktop/reserva-ficha.png" width="410" alt="Ficha de reserva en escritorio: desglose noche por noche según temporada, servicios adicionales, resumen económico y saldo pendiente" /></td>
    <td><img src="docs/screenshots/desktop/facturacion.png" width="410" alt="Vista Facturación en escritorio: ingresos del periodo por método de pago, cuentas por cobrar e historial de pagos" /></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile/hoy.png" width="200" alt="Vista Hoy en móvil: resumen de ocupación, alerta de salidas con saldo pendiente y tarjetas de salidas" />
  <img src="docs/screenshots/mobile/reserva-ficha.png" width="200" alt="Ficha de reserva en móvil: fechas de estancia, datos del huésped, temporadas aplicadas y acciones" />
  <img src="docs/screenshots/mobile/habitaciones.png" width="200" alt="Vista Habitaciones en móvil: ganchos por piso con tipos de habitación, disponibilidad y huéspedes actuales" />
  <img src="docs/screenshots/mobile/huesped.png" width="200" alt="Ficha de huésped en móvil: datos de contacto y resumen financiero acumulado de sus estancias" />
</p>

<p align="center"><em>Capturas de la demo en el navegador tomadas a 1440×900 (escritorio) y 412×915 (móvil) con datos ficticios.</em></p>

## Funciones

Posada está pensado para hoteles independientes de 10 a 60 habitaciones. Todos los cálculos de negocio y las validaciones de estado corren en el servidor (y se replican en la demo del navegador) bajo el contrato de [docs/api.md](docs/api.md).

- **Hoy**: tablero de llaves agrupado por piso (`Libre`, `Ocupada`, `Llega hoy`, `Sale hoy`, `Fuera de servicio`), resumen de ocupación diaria e ingresos del mes, llegadas, salidas, huéspedes en casa, proyección de 7 días y alertas para salidas con saldo pendiente.
- **Reservas**: cuadro de ocupación de 14 días por habitación y temporada, búsqueda por código o huésped, flujo de estados (`PENDING` → `CONFIRMED` → `CHECKED_IN` → `CHECKED_OUT`, o `CANCELLED`) y ficha con desglose por noche, servicios y pagos.
- **Habitaciones**: tablero de llaves por piso o vista en tabla con filtros de disponibilidad, tipo de habitación, capacidad, precio base y estado fuera de servicio.
- **Huéspedes**: directorio con búsqueda por nombre, documento o correo, validación de documento único por hotel, datos de contacto y saldo acumulado de todas las estancias activas.
- **Facturación**: ingresos del periodo desglosados por método de pago (`CASH`, `CARD`, `TRANSFER`), cuentas por cobrar, registro de abonos o pagos totales (limitados al saldo pendiente) y anulación de pagos.
- **Catálogo (solo `admin`)**: gestión multi-hotel, tipos de habitación, temporadas sin solapamiento con línea de tiempo de 12 meses y detección de huecos, matriz de tarifas por noche (`temporada × tipo`) y servicios adicionales.
- **Usuarios y roles (solo `admin`)**: cuentas por hotel con roles `admin` (catálogo, usuarios y cambio de hotel) y `recepcion` (operación diaria en su hotel asignado), protegidas con JWT de 15 minutos y refresh tokens rotativos de 7 días.

### Reglas del negocio

- **Precio por noche al cruzar temporadas**: cuando una estancia abarca distintas temporadas, cada noche se liquida según la tarifa activa de esa temporada y tipo de habitación, o con `base_price × price_multiplier` (o `base_price` si no hay temporada).
- **Sin dobles reservas**: la disponibilidad usa intervalos semiabiertos `[start_date, end_date)` sobre reservas `PENDING`, `CONFIRMED` y `CHECKED_IN` (el día de salida puede coincidir con el de llegada de otra reserva) y valida la capacidad (`min(room.capacity, roomtype.max_people)`).
- **Saldo siempre visible**: `balance = room_amount + services_amount - active_payments`, calculado en `DECIMAL(12,2)` con el precio unitario congelado en los servicios de la reserva (`payment_status`: `UNPAID`, `PARTIAL`, `PAID`).
- **Transiciones protegidas**: el check-out se bloquea si `balance > 0`, y la cancelación se deshabilita mientras existan pagos activos.

## Demo en vivo

La demo pública en [https://posada-hotel.vercel.app/demo/](https://posada-hotel.vercel.app/demo/) corre por completo en el navegador con datos ficticios (`Hotel Los Almendros`) y no requiere servidor.

- Las fechas se desplazan automáticamente para que la fecha de referencia de la semilla coincida con el día actual del visitante.
- Los cambios se guardan solo en el `localStorage` de ese navegador; usa **Reiniciar demo** en la barra superior para volver al estado inicial.

| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| `admin` | `admin@posada.demo` | `demo-admin` |
| `recepcion` | `recepcion@posada.demo` | `demo-recepcion` |

## Tecnologías

| Capa | Tecnologías |
| :--- | :--- |
| Frontend | Angular 20, PrimeNG 20, Tailwind CSS 4, RxJS, TypeScript |
| Backend | Node.js, Express 5, Sequelize, TypeScript, Zod, Helmet, JWT |
| Base de datos | SQLite (por defecto con `sqlite3`), PostgreSQL (`pg`) o MySQL (`mysql2`), con migraciones `umzug` |
| Pruebas | Vitest + Supertest (`backend-Hotel`), Jasmine + Karma (`frontend-Hotel`) |

## Ejecución local

### Requisitos

- **Node.js 22+** (versión fijada en [`.nvmrc`](.nvmrc)) y `npm`.

Clona el repositorio:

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

Edita `backend-Hotel/.env` y define `JWT_SECRET` (mínimo 32 caracteres, por ejemplo con `openssl rand -hex 32`), `ADMIN_EMAIL` y `ADMIN_PASSWORD` (mínimo 8 caracteres). Activa `SEED_DEMO=true` si quieres cargar también el hotel ficticio de la demo junto al usuario administrador inicial.

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

La API escucha por defecto en `http://localhost:4000` (SQLite guarda los datos en `./data/posada.sqlite`).

### 2. Frontend (`frontend-Hotel`)

En otra terminal:

```bash
cd frontend-Hotel
npm install
npm start
```

Abre `http://localhost:4200` en el navegador.

### 3. Demo local en el navegador (sin backend)

Desde `frontend-Hotel/`:

```bash
npx ng serve --configuration demo
```

Para despliegue en producción con PostgreSQL, MySQL o SQLite y Nginx, consulta [docs/self-hosting.es.md](docs/self-hosting.es.md).

## Estructura del proyecto

```text
posada/
├── backend-Hotel/     # API REST con Express 5 + Sequelize, lógica de dominio, migraciones y pruebas
├── frontend-Hotel/    # Aplicación Angular 20 + PrimeNG 20 y modo demo autónomo en el navegador
├── docs/              # Contrato de API, arquitectura, guías de instalación propia, manuales y capturas
└── website/           # Página web pública
```

## Documentación

- [Contrato de la API (`docs/api.md`)](docs/api.md) — Rutas, transiciones de estado, tarifas, disponibilidad y formato de errores.
- [Arquitectura (`docs/architecture.md`)](docs/architecture.md) — Diagramas de capas, flujo de peticiones, modo demo y modelo de datos.
- [Guía de instalación propia (`docs/self-hosting.es.md`)](docs/self-hosting.es.md) — Despliegue en producción, variables de entorno, motores de base de datos, Nginx y respaldos ([English](docs/self-hosting.md)).
- [Manual del usuario (`docs/manual-usuario.md`)](docs/manual-usuario.md) — Guía operativa para recepción.
- [Manual de sistemas (`docs/manual-sistemas.md`)](docs/manual-sistemas.md) — Documentación técnica y administrativa del sistema.

## Contribuir

Se reciben aportes. Consulta [CONTRIBUTING.es.md](CONTRIBUTING.es.md) ([English](CONTRIBUTING.md)) para ver la preparación del entorno, las pruebas de CI, las convenciones de código y las reglas de negocio.

## Seguridad

No reportes vulnerabilidades de seguridad en issues o pull requests públicos. Sigue el canal privado indicado en [SECURITY.md](SECURITY.md).

## Licencia

Publicado bajo la [Licencia MIT](LICENSE) — Copyright (c) 2025-2026 [Yoner Isaza](https://github.com/y0ner).
