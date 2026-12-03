# Brief M-03 · Habitaciones

- **Rama:** `feat/modulo-habitaciones` · **Lee primero:** `docs/agentes/briefs/M-00-comun.md`, `docs/diseno/tablero-llaves/habitaciones.html` y la fila Habitación del Catálogo en `docs/api.md`.
- **Objetivo:** ver y administrar las habitaciones del hotel como un tablero de llaves: estado de hoy, tipo, capacidad, precio base y próximas reservas.

## Archivos permitidos

- `frontend-Hotel/src/app/features/habitaciones/**`
- Borrar `frontend-Hotel/src/app/components/Habitacion/**`

## Qué hacer

1. Rutas: `''` tablero/lista, `:id` detalle, `nueva` y `:id/editar` (solo admin; usa `rolGuard('admin')` de `src/app/guards/`).
2. Vista principal como la maqueta: pisos con sus llaveros (`ui-llavero`), filtros por tipo, estado y piso, y alternar entre tablero y tabla (número, piso, tipo, capacidad, precio base, estado de hoy, próxima llegada). Estado de hoy calculado desde `GET /api/reservations?from=hoy&to=mañana` (no inventes estados).
3. Detalle (`:id`): datos de la habitación, reserva actual y próximas (de `GET /api/reservations?room_id=`), con enlaces a sus fichas y botón "Nueva reserva" (`/reservas/nueva?habitacion=<id>`). Admin: "Marcar fuera de servicio / disponible" (`PATCH available`), Editar y Desactivar (borrado lógico con confirmación).
4. Formulario (admin): número, piso, tipo (de `GET /api/room-types`), capacidad, precio base (≥ 0), descripción; errores 400/409 en cada campo (número repetido).
5. Recepción ve todo pero sin acciones de administración.
6. Móvil: 4 llaveros por fila, filtros en un panel plegable.
7. Pruebas: agrupación por piso, cálculo del estado de hoy, filtros, acciones de admin ocultas para recepción.
