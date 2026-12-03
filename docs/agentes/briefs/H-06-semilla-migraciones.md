# Brief H-06 · Migraciones, semilla y exportación de la demo

- **Rama:** `feat/semilla` · **Worktree:** `worktrees/posada-feat-semilla`
- **Lee primero:** `AGENTS.md` y `docs/api.md` completo, sobre todo **Base de datos y scripts del backend** y **Semilla de la demo** (al final).
- **Objetivo:** que una instalación nueva cree su esquema con migraciones, tenga un administrador y, si se pide, el hotel ficticio de la demo; y que el frontend reciba esos mismos datos en `semilla.json`.

## Contexto (por qué)

- Hoy el esquema solo se crea con `sequelize.sync` (`src/database/init.ts`, `DB_SYNC`); no hay migraciones, ni roles, ni usuario inicial: una instalación nueva no puede iniciar sesión.
- `umzug` y `@faker-js/faker` ya están en `package.json`. No agregues dependencias.
- Modelos: `src/models/*.ts` y `src/models/authorization/*.ts`, asociaciones en `src/models/associations.ts`. **No cambies los modelos.**
- Las pruebas usan `initDatabase({ force: true })` con SQLite en memoria: no lo rompas.

## Archivos permitidos

- `backend-Hotel/src/database/migrations/**` (**nuevo**)
- `backend-Hotel/src/database/migrador.ts` (**nuevo**), `backend-Hotel/src/database/semilla/**` (**nuevo**)
- `backend-Hotel/src/scripts/{migrar,sembrar,exportar-demo}.ts` (**nuevos**)
- `backend-Hotel/package.json` (solo `scripts`), `backend-Hotel/.env.example`
- `backend-Hotel/src/models/associations.ts` (solo quitar el `console.log`)
- `backend-Hotel/tests/database/**` (**nuevo**)
- `frontend-Hotel/src/app/demo/semilla.json` (**nuevo**, generado por tu script)

## Qué hacer

1. **Migraciones** (`umzug` con `SequelizeStorage`, archivos `.ts` numerados, `up` y `down` con `queryInterface`):
   - `0001-esquema-inicial.ts` crea todas las tablas de los modelos actuales con sus columnas, tipos (`DECIMAL(12,2)`, `DECIMAL(8,4)`, `DATEONLY`, ENUM), claves foráneas e índices únicos (`rooms(hotel_id, number)`, `clients(hotel_id, document)`). Léelos del código de cada modelo; no inventes columnas.
   - `src/database/migrador.ts` exporta `crearMigrador(sequelize)`.
   - `src/scripts/migrar.ts`: `up` por defecto y `down` con el argumento `down`.
2. **Semilla** (`src/database/semilla/`):
   - `base.ts`: roles `admin` y `recepcion` (idempotente, `findOrCreate`) y el administrador de `ADMIN_EMAIL`/`ADMIN_PASSWORD` (falla con un mensaje claro si faltan o la clave tiene menos de 8 caracteres). Hotel inicial `HOTEL_NAME` (por defecto "Mi hotel") si no hay ninguno.
   - `demo.ts`: `construirDemo()` devuelve los datos de la demo como **objetos planos** (sin tocar la base), con `faker.seed(2041)` y locale `es` / `es_MX`, para que siempre salgan iguales. `sembrarDemo()` los inserta.
   - Datos de la demo (ficticios; respétalos al pie de la letra porque las maquetas del diseño ya los muestran):
     - Hotel **"Hotel Los Almendros"**, Riohacha, La Guajira, Colombia, 3 estrellas. Fecha de referencia **2026-12-04**.
     - 24 habitaciones: piso 1 = 101–108, piso 2 = 201–208, piso 3 = 301–308. Tipos: Sencilla (max 2, base 180000), Doble (max 3, 240000), Familiar (max 5, 320000), Suite (max 2, 450000). Piso 1: 101–104 Sencilla, 105–108 Doble. Piso 2: 201–204 Doble, 205–207 Familiar, 208 Suite. Piso 3: 301–304 Doble, 305–306 Familiar, 307–308 Suite. La 306 con `available = false` (fuera de servicio).
     - Temporadas: "Temporada media" 2026-11-01 a 2026-12-14 (multiplicador 1, tarifas = base) y "Temporada alta de fin de año" 2026-12-15 a 2027-01-15 (multiplicador 1.3; tarifas Sencilla 234000, Doble 312000, Familiar 416000, Suite 585000).
     - Servicios: Desayuno 25000, Lavandería 38000, Minibar, Transporte aeropuerto, Tour Cabo de la Vela (precios razonables en COP).
     - El día 2026-12-04: 18 de 24 ocupadas: 14 en casa que siguen, 4 salen ese día, 6 llegan ese día; 1 fuera de servicio (306).
     - Reserva destacada (CONFIRMED): Ana Lucía Barros, habitación 205, 3 huéspedes, 2026-12-12 a 2026-12-17; servicios desayuno ×6 y lavandería ×1; pago por transferencia de 900000 → saldo 1080000.
     - Salida del día con saldo: habitación 304, Kevin Andrés Iguarán, saldo 186000.
     - Nombres variados (colombianos y algunos extranjeros: Mariana Pacheco Ríos, Julián Ospina, Claudia Fernández, Luis Felipe Brito, Sofía Arregocés, Hans Becker, Camille Durand, Rafael Epiayú, Daniela Mejía Zuleta, Óscar Pimienta…); el resto con faker. Documentos inventados.
     - Historia: reservas `CHECKED_OUT` pagadas de noviembre (ingresos de noviembre cercanos a 61.230.000) y del 1 al 4 de diciembre (cercanos a 18.640.000), algunas `CANCELLED`, y reservas futuras `PENDING`/`CONFIRMED` hasta mediados de enero. Mezcla de métodos de pago. Check-in y check-out con sus registros.
     - Usuarios demo: `admin@posada.demo` / `demo-admin` (admin) y `recepcion@posada.demo` / `demo-recepcion` (recepcion).
     - Los montos de las reservas se calculan con las funciones de `src/domain/reservas.ts` (`cotizar`, `calcularMontos`), nunca a mano; ningún pago supera el saldo; no hay dos reservas que ocupen la misma habitación la misma noche (usa `seSolapan`).
   - `src/scripts/sembrar.ts`: corre `base` y, con `SEED_DEMO=true`, `demo`.
3. **Exportación:** `src/scripts/exportar-demo.ts` escribe `frontend-Hotel/src/app/demo/semilla.json` desde `construirDemo()` con el formato exacto de `docs/api.md` (`version`, `reference_date`, `credentials`, `tables`; sin contraseñas ni campos calculados; `users` con `roles`). JSON con sangría de 2 espacios. Genera el archivo y súbelo en tu commit.
4. **Scripts de `package.json`:** `db:migrate`, `db:migrate:down`, `db:seed`, `demo:export` (con `ts-node`, como `dev`).
5. **`.env.example`:** añade `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `HOTEL_NAME` y `SEED_DEMO=false`, comentados en español.
6. **Pruebas** (`tests/database/`):
   - Las migraciones en SQLite en memoria crean cada tabla de los modelos con las mismas columnas que `Model.getAttributes()`, y `down` las borra.
   - `construirDemo()` da 24 habitaciones, 18 ocupadas el 2026-12-04, la reserva de Ana Lucía Barros con saldo 1080000, ninguna doble reserva y ningún saldo negativo; dos llamadas dan exactamente los mismos datos.
   - Base + demo se insertan sin errores sobre una base migrada.

## Criterios de aceptación

- [ ] `npx tsc --noEmit` sin errores.
- [ ] `npx vitest run` en verde (todas, no solo las tuyas).
- [ ] `frontend-Hotel/src/app/demo/semilla.json` existe, sin `password` ni `$2`.
- [ ] `grep -rn "console.log" backend-Hotel/src/models` no devuelve nada.

**Verificación permitida:** `npx tsc --noEmit`, `npx vitest run` y `npm run demo:export` dentro de `backend-Hotel/`. No instales dependencias.

## Qué se probará en el entorno real (lo hace el humano)

Base nueva: `npm run db:migrate`, `npm run db:seed` con `SEED_DEMO=true`, iniciar sesión con `admin@posada.demo` y ver el hotel Los Almendros con 24 habitaciones.
