# Brief H-10 · Documentación para colaborar y para instalar

- **Rama:** `docs/guias` · **Worktree:** `worktrees/posada-docs-guias`
- **Lee primero:** `AGENTS.md`, `docs/api.md` completo (sobre todo **Base de datos y scripts del backend**), `backend-Hotel/package.json`, `backend-Hotel/.env.example`, `frontend-Hotel/package.json`, `frontend-Hotel/angular.json`, `.github/workflows/ci.yml`, `LICENSE` y los manuales de `docs/`.
- **Objetivo:** que alguien que llega al repositorio sepa instalar Posada en su servidor y contribuir, con guías sobrias y exactas (todo comando que escribas debe existir).

## Contexto (por qué)

- Posada es un sistema de gestión para hoteles independientes (recepción y administración): reservas con precio por noche según temporada, disponibilidad sin dobles reservas, check-in/out, servicios y pagos con saldo. Angular 20 + PrimeNG + Tailwind en el frontend; Express 5 + Sequelize en el backend; SQLite por defecto, PostgreSQL o MySQL. Licencia MIT. Autor: Yoner Isaza.
- La demo pública corre entera en el navegador con datos ficticios; el backend real es para instalarlo uno mismo.
- Estilo: sobrio, sin emojis, sin insignias de relleno, sin frases de marketing. El README lo hace otro agente más adelante: **no lo toques**.
- Algunos scripts llegan en otra rama en paralelo; usa exactamente estos nombres: `npm run db:migrate`, `npm run db:migrate:down`, `npm run db:seed` (variables `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `HOTEL_NAME`, `SEED_DEMO`), `npm run demo:export`, y en el frontend la configuración `demo` de Angular (`npx ng build --configuration demo`).

## Archivos permitidos

- `CONTRIBUTING.md` y `CONTRIBUTING.es.md` (**nuevos**)
- `docs/self-hosting.md` y `docs/self-hosting.es.md` (**nuevos**)
- `docs/architecture.md` (**nuevo**)
- `CHANGELOG.md` (**nuevo**)
- `SECURITY.md` (**nuevo**)
- `.github/ISSUE_TEMPLATE/bug_report.md`, `.github/ISSUE_TEMPLATE/feature_request.md`, `.github/ISSUE_TEMPLATE/config.yml` (**nuevos**)

## Qué hacer

1. **`docs/self-hosting.md`** (inglés) y **`.es.md`** (español), con el mismo contenido:
   requisitos (Node 22, ver `.nvmrc`); clonar; backend: `npm ci`, copiar `.env.example` a `.env` y explicar **cada** variable de ese archivo; elegir motor (SQLite, PostgreSQL, MySQL) con un ejemplo de `DB_*` para cada uno; `npm run db:migrate`, `npm run db:seed`, `npm run build` y `npm start`; frontend: `npm ci`, `apiUrl` de `src/environments/environment.production.ts` (`/api`) y servirlo detrás del mismo dominio con un proxy inverso (ejemplo corto de Nginx que sirve `dist/` y pasa `/api` al backend); copias de seguridad de la base; actualizar a una versión nueva (`git pull`, `npm ci`, `npm run db:migrate`).
   Nota de seguridad: `JWT_SECRET` largo y aleatorio (`openssl rand -hex 48`), `CORS_ORIGIN` con el dominio real, nunca subir `.env`.
2. **`CONTRIBUTING.md`** (inglés) y **`.es.md`** (español): preparar el entorno, estructura del repositorio (backend, frontend, `docs/`), cómo correr pruebas (`npm test` en el backend; `npx ng test --watch=false` en el frontend) y lo que corre la CI; convenciones (commits convencionales en español, ramas `feat/…`, `fix/…`, `docs/…`; PR contra `dev` con la plantilla `.github/pull_request_template.md`); reglas de negocio que no se rompen (resume en 5 líneas las de `docs/api.md` y remite allí).
3. **`docs/architecture.md`** (inglés): un diagrama Mermaid de capas (Angular → interceptor → API Express → rutas → `authMiddleware` + `PERMISOS` → controladores → `domain/` puro y `services/` → Sequelize → SQLite/PostgreSQL/MySQL; y el modo demo: Angular → interceptor demo → `localStorage` con `semilla.json`), el modelo de datos (Mermaid `erDiagram` con las tablas y relaciones reales de `src/models`), y el ciclo de la reserva (`stateDiagram-v2`).
4. **`CHANGELOG.md`** (formato Keep a Changelog, inglés): sección `[Unreleased]` con lo que ya cambió respecto al proyecto original (autenticación con refresh tokens y permisos por rol; precio por noche por temporada; disponibilidad sin dobles reservas; saldo y estado de pago calculados; dinero en DECIMAL; validación con zod; rutas nuevas en minúsculas; SQLite/PostgreSQL/MySQL; CI). Nada de fechas inventadas.
5. **`SECURITY.md`**: cómo reportar una vulnerabilidad en privado (GitHub Security Advisories del repositorio `y0ner/posada`), qué versión recibe correcciones.
6. **Plantillas de issues** cortas en español, y `config.yml` con `blank_issues_enabled: false`.

## Criterios de aceptación

- [ ] Cada comando y cada variable mencionados existen en los archivos del repositorio (o en la lista de scripts de arriba).
- [ ] Sin emojis, sin insignias, sin enlaces a sitios que no existen.
- [ ] Los diagramas Mermaid usan sintaxis válida (sin paréntesis ni dos puntos sin comillas dentro de etiquetas).

**Verificación permitida:** solo lectura de archivos; no corras `npm`.

## Qué se probará en el entorno real (lo hace el humano)

Leer las guías en GitHub y ver que los diagramas se dibujan.
