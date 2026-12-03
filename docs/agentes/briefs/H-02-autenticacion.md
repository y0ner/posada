# Brief H-02 · Autenticación, sesiones y permisos

- **Rama:** `feat/autenticacion` · **Worktree:** `worktrees/posada-feat-autenticacion`
- **Lee primero:** `AGENTS.md` y `docs/api.md` (secciones Convenciones, Roles y Autenticación y usuarios).
- **Objetivo:** cerrar los huecos críticos de seguridad: nadie entra sin token, nadie se da permisos solo, y nunca se devuelve una contraseña.

## Contexto (por qué)

- `src/routes/authorization/user.ts`: `GET` y `POST /api/users` **sin autenticación** devuelven todos los usuarios con el hash de su contraseña.
- `src/routes/authorization/{role,resource,resourceRole,role_user}.ts`: rutas `/public` hacen CRUD de roles y permisos **sin token**; `refresh_token.ts` expone `/refresk-token` con todos los tokens.
- `src/controllers/authorization/auth.controller.ts`: `/api/register` es público, acepta `hotel_id` e `is_active` del cliente y crea un "Default Hotel"; `login` busca `is_active: true` en un ENUM de texto (falla en PostgreSQL) y devuelve `user` con `password`.
- `src/models/authorization/User.ts`: `JWT_SECRET || 'secret'`, token de 10 min, refresh de 5 min que nadie usa.
- `src/middleware/auth.ts`: autoriza comparando `req.originalUrl` (incluye la query) con expresiones regulares sin escapar sacadas de la tabla `resources`. Falla con `?roomId=…` y no hay interfaz para administrar esas tablas.
- Contratos: `src/types/express.d.ts` (`req.user`), `src/http/errores.ts`, `src/http/validar.ts`, `src/http/sesion.ts`.
- Todas las rutas del proyecto ya importan `authMiddleware` de `src/middleware/auth.ts`: **conserva ese nombre exportado**.
- Otros agentes reescriben en paralelo los demás modelos, controladores y rutas, `src/config`, `src/database` y `src/app.ts`: no los toques.

## Archivos permitidos

- `backend-Hotel/src/middleware/auth.ts`
- `backend-Hotel/src/auth/permisos.ts` (**nuevo**)
- `backend-Hotel/src/auth/tokens.ts` (**nuevo**)
- `backend-Hotel/src/models/authorization/*` (borra `Resource.ts` y `ResourceRole.ts`)
- `backend-Hotel/src/controllers/authorization/*` (borra los que ya no se usen)
- `backend-Hotel/src/routes/authorization/*` (borra los que ya no se usen)
- `backend-Hotel/src/routes/index.ts` (**solo** las entradas de autorización)
- `backend-Hotel/tests/auth/permisos.test.ts` (**nuevo**)
- `backend-Hotel/tests/auth/tokens.test.ts` (**nuevo**)
- `backend-Hotel/tests/helpers/sesion.ts` (**nuevo**)

## Qué hacer

1. **`src/auth/tokens.ts`:**
   - Lee `process.env.JWT_SECRET` al usarlo y lanza un error si falta o tiene menos de 32 caracteres; nada de valores por defecto.
   - `firmarAccessToken({ id })` (15 min) y `verificarAccessToken(token)` → `{ id }`; lanza `HttpError(401, "Token inválido o vencido")`.
   - `crearRefreshToken(userId, deviceInfo?)`: valor aleatorio (`crypto.randomBytes(48).toString("hex")`); guarda en `refresh_tokens.token` el **hash SHA-256**, `expires_at` a 7 días y `is_valid = true`; devuelve el valor sin hash.
   - `rotarRefreshToken(valor)`: valida, invalida el usado y crea otro. Devuelve `{ userId, refreshToken }`.
   - `revocarRefreshToken(valor)`.
2. **Modelos:**
   - `User`: columna `status` ENUM(`ACTIVE`,`INACTIVE`) en lugar de `is_active`. `defaultScope` sin `password`, `scope("conPassword")` y un `toJSON()` que nunca incluya `password`. Hash con bcrypt (coste 10) en `beforeCreate` y en `beforeUpdate` **solo si** `password` cambió (`user.changed("password")`; hoy re-hashea el hash). Relación `belongsToMany(Role, { through: RoleUser })`. Quita `generateToken` y `generateRefreshToken`.
   - `Role` y `RoleUser`: consérvalos.
   - `RefreshToken`: consérvalo y ajústalo a lo anterior.
   - Borra `Resource` y `ResourceRole`.
3. **`src/auth/permisos.ts`:**
   - Exporta `ROLES = ["admin", "recepcion"] as const`.
   - Exporta una tabla `PERMISOS: Record<string, readonly string[]>` con clave `"<MÉTODO> <ruta Express>"` (p. ej. `"GET /api/reservations/:id"`), que cubra **todas** las rutas protegidas de `docs/api.md` con exactamente esas rutas y los roles de la sección Roles.
   - Exporta `puedeAcceder(roles, metodo, ruta)`, que **niega** lo que no esté en la tabla.
4. **`src/middleware/auth.ts`:** `authMiddleware`:
   - Lee el Bearer, lo verifica, carga el usuario `ACTIVE` con sus roles activos y deja `req.user = { id, hotel_id, roles }`.
   - Autoriza con `puedeAcceder(req.user.roles, req.method, req.baseUrl + req.route.path)`. En un middleware de ruta, Express ya fijó `req.route`; si no existe, 403.
   - Responde con `next(new HttpError(401 | 403, mensaje))`. Ningún `details: error.message`.
5. **Controladores y rutas** (exactamente las de `docs/api.md`):
   - `POST /api/auth/login`, con `express-rate-limit`: 10 intentos por IP cada 15 min y respuesta `{ error: "Demasiados intentos, espera unos minutos" }`.
   - `POST /api/auth/refresh`, `POST /api/auth/logout` y `GET /api/auth/me`.
   - `GET|POST /api/users`, `GET|PATCH|DELETE /api/users/:id` (borrado lógico: `status = INACTIVE`) y `GET /api/roles`.
   - Valida los cuerpos con `validar(...)`. Al crear o editar, los roles se asignan **por nombre**.
   - `user` en la respuesta = `{ id, username, email, hotel_id, roles, status, hotel: { id, name } }`.
   - Borra `/api/register`, `/refresk-token`, todas las rutas `/public`, resources, resourceRoles y roleUsers.
6. **`src/routes/index.ts`:** deja solo los módulos de autorización que existan (auth, users, roles) y no toques las demás entradas.
7. **`tests/helpers/sesion.ts`:** `crearUsuarioConToken({ rol, hotelId })` crea (con `findOrCreate`) el rol y un usuario de prueba y devuelve `{ user, accessToken }`. Lo usarán las pruebas de integración de la oleada 2.
8. **Pruebas:**
   - `permisos.test.ts`: `admin` puede `POST /api/hotels`; `recepcion` no puede; `recepcion` puede `GET /api/reservations` y `POST /api/reservations/:id/check-in`; una ruta desconocida se niega; cada ruta de `docs/api.md` que nombres tiene al menos un rol.
   - `tokens.test.ts`: firma y verifica; un token alterado o vencido lanza 401; un secreto corto lanza un error.
   - El `vitest.config.ts` con las variables de prueba llega en otra rama (H-01): fija `process.env.JWT_SECRET` dentro de tus archivos de prueba y no importes nada que abra la base de datos.

## Criterios de aceptación

- [ ] `npx tsc --noEmit` sin errores.
- [ ] `npx vitest run tests/auth` en verde (son pruebas sin base de datos: puedes correrlas).
- [ ] `grep -rn "'secret'\|\"secret\"\|/public\|register\|refresk\|originalUrl" backend-Hotel/src` no devuelve nada.
- [ ] `grep -rn "password" backend-Hotel/src/controllers/authorization` solo muestra lecturas del cuerpo y el `scope("conPassword")` del login.

**Verificación permitida:** `npx tsc --noEmit` y `npx vitest run tests/auth` dentro de `backend-Hotel/`.

## Qué se probará en el entorno real (lo hace el humano)

Entrar con el usuario de la semilla (oleada 2), dejar la sesión abierta más de 15 min y comprobar que sigue viva, y ver que `GET /api/users` sin token responde 401.
