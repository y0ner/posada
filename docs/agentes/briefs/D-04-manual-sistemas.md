# Brief D-04 · Manual de sistemas

- **Rama:** `docs/manual-sistemas` · **Worktree:** `worktrees/posada-docs-manual-sistemas`
- **Lee primero:** `docs/agentes/briefs/D-00-comun.md`, `docs/architecture.md`, `docs/self-hosting.es.md`, `docs/api.md`, `backend-Hotel/.env.example`, `backend-Hotel/package.json`, `backend-Hotel/src/{app.ts,config,database,auth,middleware,domain}/**`, `frontend-Hotel/angular.json`, `frontend-Hotel/src/environments/*` y `frontend-Hotel/src/app/core/demo/README.md`.

## Archivos permitidos

- `docs/manual-sistemas.md` (reescríbelo entero; el actual describe la arquitectura vieja y tiene emojis).

## Qué hacer

Manual técnico en español para quien instala y mantiene Posada. **Enlaza** `self-hosting.es.md`, `architecture.md` y `api.md` en vez de copiarlos; aquí va lo que falta:
1. Visión general y diagrama Mermaid breve (navegador → Angular → API Express → Sequelize → SQLite/PostgreSQL/MySQL; y el modo demo: interceptor → API simulada en `localStorage`).
2. Variables de entorno (tabla con cada variable de `.env.example`, si es obligatoria, valor por defecto y efecto).
3. Base de datos: motores, migraciones (`db:migrate`, `db:migrate:down`), semilla (`db:seed` y sus variables), respaldo y restauración de SQLite y de PostgreSQL/MySQL (comandos estándar `sqlite3 .backup`, `pg_dump`, `mysqldump`).
4. Seguridad: JWT de 15 min y refresh rotativo, permisos por rol en código (`src/auth/permisos.ts`), límite de intentos de login, helmet, CORS, cuerpos > 100 kB → 413. Qué hacer si se filtra `JWT_SECRET` (rotarlo invalida los access tokens; revocar refresh tokens).
5. Frontend: entornos (`environment.ts`, `.production.ts`, `.demo.ts`), configuraciones de build, cómo se sirve detrás del mismo dominio que `/api`.
6. Modo demo: cómo funciona, clave `posada-demo-v1`, corrimiento de fechas, regenerar la semilla (`npm run demo:export` en backend).
7. Pruebas: comandos exactos de backend y frontend.
8. Solución de problemas comunes (409 de disponibilidad o solape, 401 tras dormir el equipo, CORS, puerto ocupado).

Sin emojis. Cada comando y variable verificado contra el repo.

## Criterios de aceptación

- [ ] Cada variable de la tabla existe en `backend-Hotel/.env.example` o en `src/config`; cada `npm run X` existe en su `package.json`.
- [ ] `grep -nP "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]" docs/manual-sistemas.md` no devuelve nada.
