# Brief M-07 · Usuarios

- **Rama:** `feat/modulo-usuarios` · **Lee primero:** `docs/agentes/briefs/M-00-comun.md` y la sección **Autenticación y usuarios** de `docs/api.md`. Sin maqueta propia: aplica el sistema de `docs/diseno/tablero-llaves/estilos.css`.
- **Objetivo:** que el administrador cree, edite y desactive las cuentas de recepción y administración, sin ver nunca una contraseña.

## Archivos permitidos

- `frontend-Hotel/src/app/features/usuarios/**`

## Qué hacer

1. `features/usuarios/usuarios.api.ts`: `GET|POST /api/users`, `GET|PATCH|DELETE /api/users/:id`, `GET /api/roles`.
2. Lista: nombre de usuario, correo, roles (insignias), hotel, estado; filtro por rol y estado.
3. Crear/editar en un panel lateral: usuario, correo, contraseña (mín. 8; al editar, opcional con "dejar vacía para no cambiarla"), hotel (admin), roles por nombre (`admin`, `recepcion`); errores 400/409 en cada campo.
4. Desactivar con confirmación; un admin no puede desactivarse a sí mismo (ocultar la acción para el usuario actual de `AuthService`).
5. Móvil: lista en tarjetas.
6. Pruebas: contraseña no se envía si queda vacía al editar, la acción de desactivar no aparece para el usuario actual, roles enviados por nombre.
