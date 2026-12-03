# Brief H-01 · Plataforma del servidor

- **Rama:** `feat/plataforma` · **Worktree:** `worktrees/posada-feat-plataforma`
- **Lee primero:** `AGENTS.md` (reglas obligatorias) y `docs/api.md` (convenciones y errores).
- **Objetivo:** que el backend arranque con SQLite sin instalar nada, rechace configuraciones inseguras, responda errores sin filtrar detalles y se pueda probar con supertest.

## Contexto (por qué)

- `src/config/index.ts` crea la app dentro de la clase `App`, usa `cors()` abierto a cualquier origen, no tiene helmet ni manejador de errores y conecta la base antes de escuchar. No hay forma de probar la app sin abrir un puerto.
- `src/database/db.ts` solo soporta MySQL y PostgreSQL (Oracle y SQL Server ya se quitaron), registra en consola y, en `syncDatabase()` (líneas ~70-95), corre un `UPDATE` de estados y `sequelize.sync({ alter: true })` en cada arranque, lo que altera tablas de producción.
- La app debe usar **SQLite por defecto** (paquete `sqlite3`, ya instalado) y PostgreSQL o MySQL como opción.
- Contratos que ya existen y usarás: `src/http/errores.ts` (`HttpError`), `src/routes/index.ts` (cada módulo expone `routes(app)`).
- Otros agentes cambian en paralelo los modelos, controladores y rutas: **no los toques**.

## Archivos permitidos

- `backend-Hotel/src/app.ts` (**nuevo**)
- `backend-Hotel/src/server.ts`
- `backend-Hotel/src/config/index.ts` (puedes borrarlo si `app.ts` lo reemplaza)
- `backend-Hotel/src/config/env.ts` (**nuevo**)
- `backend-Hotel/src/database/db.ts`
- `backend-Hotel/src/database/init.ts` (**nuevo**)
- `backend-Hotel/src/middleware/errores.ts` (**nuevo**)
- `backend-Hotel/.env.example` (**nuevo**)
- `backend-Hotel/vitest.config.ts` (**nuevo**)
- `backend-Hotel/tests/helpers/app.ts` (**nuevo**)
- `backend-Hotel/tests/plataforma.test.ts` (**nuevo**)

## Qué hacer

1. **`src/config/env.ts`:** lee y valida con zod las variables y exporta un objeto `env` tipado:
   `NODE_ENV` (`development|test|production`, por defecto `development`), `PORT` (4000),
   `DB_ENGINE` (`sqlite|postgres|mysql`, por defecto `sqlite`), `DB_STORAGE` (por defecto `./data/posada.sqlite`),
   `DB_SYNC` (`true|false`, por defecto `false`), `DB_LOGGING` (`false`), `POSTGRES_HOST/PORT/USER/PASSWORD/NAME`,
   `MYSQL_HOST/PORT/USER/PASSWORD/NAME`, `JWT_SECRET` y `CORS_ORIGIN` (lista separada por comas,
   por defecto `http://localhost:4200`). Exporta también `validarEntornoDeArranque()`, que lanza un error claro
   si `JWT_SECRET` falta o tiene menos de 32 caracteres.
2. **`src/database/db.ts`:** exporta `sequelize` para los tres motores. SQLite usa `storage: env.DB_STORAGE`
   (crea la carpeta si no existe; `:memory:` para pruebas). `logging` solo si `DB_LOGGING=true`.
   Quita el `UPDATE` de estados, `sync({ alter: true })`, `getDatabaseInfo` y los `console.log` con emojis.
3. **`src/database/init.ts`:** `initDatabase(opciones?: { force?: boolean })` hace `authenticate()`,
   llama a `setupAssociations()` (de `../models/associations`) **una sola vez** y, si `env.DB_SYNC` o
   `opciones.force`, corre `sequelize.sync({ force })` (sin `alter`). Así se evita la importación circular
   modelos ↔ `db.ts`.
4. **`src/middleware/errores.ts`:** `rutaNoEncontrada` (404 JSON `{ error: "Ruta no encontrada" }` para `/api/*`)
   y `manejadorDeErrores(err, req, res, next)`:
   - `HttpError` → su `status` y `{ error, fields? }`;
   - `UniqueConstraintError` de Sequelize → 409 `"Ya existe un registro con esos datos"`;
   - `ValidationError` de Sequelize → 400 `"Datos inválidos"` con `fields` por `path`;
   - JSON mal formado (`err.type === "entity.parse.failed"`) → 400 `"JSON inválido"`;
   - cualquier otro → 500 `"Error interno del servidor"`, registrado con `console.error` salvo en `test`, **sin** enviar `err.message`.
5. **`src/app.ts`:** `createApp()` devuelve la app de Express **sin escuchar**: `helmet()`, `cors({ origin: <lista de CORS_ORIGIN> })`,
   `express.json({ limit: "100kb" })`, `morgan("dev")` salvo en `test`, `GET /api/health` → `{ status: "ok" }`,
   registra cada módulo de `new Routes()` (como hace hoy `config/index.ts`), luego `rutaNoEncontrada` y `manejadorDeErrores` al final.
6. **`src/server.ts`:** `validarEntornoDeArranque()`, `await initDatabase()`, `createApp().listen(env.PORT)` con un mensaje
   de una línea. Si algo falla, mensaje claro y `process.exit(1)`.
7. **`.env.example`:** todas las variables de `env.ts`, comentadas en español, con valores de ejemplo seguros
   (`DB_ENGINE=sqlite`, `DB_SYNC=true` para desarrollo, `JWT_SECRET=` vacío con la instrucción `openssl rand -hex 32`).
   Ninguna contraseña real.
8. **`vitest.config.ts`:** entorno `node`, `include: ["tests/**/*.test.ts"]`, `fileParallelism: false`, y `env` con
   `NODE_ENV=test`, `DB_ENGINE=sqlite`, `DB_STORAGE=:memory:`, `JWT_SECRET` de prueba de 64 caracteres.
9. **`tests/helpers/app.ts`:** `prepararApp()` → `await initDatabase({ force: true })` y devuelve `createApp()`.
10. **`tests/plataforma.test.ts`** (supertest): health 200; `/api/no-existe` → 404 JSON; JSON mal formado → 400;
    cabecera de helmet presente; CORS permite `http://localhost:4200` y no otro origen; el manejador convierte un
    `HttpError(409, "x")` y un `Error("secreto")` en `{ error: "x" }` y `{ error: "Error interno del servidor" }`
    (monta una app mínima de prueba con el manejador); `validarEntornoDeArranque` falla con un secreto corto.

## Criterios de aceptación

- [ ] `npx tsc --noEmit` sin errores.
- [ ] `npx vitest run tests/plataforma.test.ts` en verde (puedes correrlo: usa SQLite en memoria).
- [ ] `grep -rn "alter: true\|cors()\|getDatabaseInfo" backend-Hotel/src` no devuelve nada.
- [ ] `grep -rn "err.message\|error.message" backend-Hotel/src/middleware/errores.ts` no devuelve nada.

**Verificación permitida:** `npx tsc --noEmit` y `npx vitest run tests/plataforma.test.ts` dentro de `backend-Hotel/`.

## Qué se probará en el entorno real (lo hace el humano)

`cp .env.example .env`, poner un `JWT_SECRET` largo, `npm run dev` y abrir `http://localhost:4000/api/health`.
