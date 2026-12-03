# Brief M-04 · Huéspedes

- **Rama:** `feat/modulo-huespedes` · **Lee primero:** `docs/agentes/briefs/M-00-comun.md`, `docs/diseno/tablero-llaves/huespedes.html` y la fila Cliente del Catálogo en `docs/api.md`.
- **Objetivo:** encontrar a un huésped por nombre, documento o correo en segundos y ver su historia: estancias, saldo pendiente y datos de contacto.

## Archivos permitidos

- `frontend-Hotel/src/app/features/huespedes/**`
- Borrar `frontend-Hotel/src/app/components/Cliente/**`

## Qué hacer

1. Rutas: `''` lista, `nuevo`, `:id` ficha, `:id/editar`.
2. Lista como la maqueta: buscador grande con `?q=` (con espera de 250 ms entre teclas), tabla densa (nombre, documento, nacionalidad, teléfono, correo, última estancia, estado actual: en casa / con reserva / sin reserva) y paginación o carga progresiva.
3. Ficha: datos de contacto, estancias (de `GET /api/reservations?client_id=` incluidas las canceladas, con insignias y enlaces a `/reservas/:id`), total gastado y saldo pendiente sumando `balance` de sus reservas activas, botón "Nueva reserva" (`/reservas/nueva?cliente=<id>`).
4. Formulario: nombre, apellido, documento, teléfono, correo (válido si viene), nacionalidad; 409 de documento repetido en el campo; recepción y admin pueden crear y editar. Desactivar con confirmación (borrado lógico).
5. Móvil: la tabla se vuelve tarjetas de una línea.
6. Pruebas: búsqueda con espera (fakeAsync), estado actual del huésped según sus reservas, error 409 en el campo documento.
