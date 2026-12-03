# Brief M-02 · Reservas (cuadro de ocupación, ficha y nueva reserva)

- **Rama:** `feat/modulo-reservas` · **Lee primero:** `docs/agentes/briefs/M-00-comun.md`, `docs/diseno/tablero-llaves/reservas.html` y la sección **Reservas** completa de `docs/api.md`.
- **Objetivo:** responder en una pantalla "¿hay una habitación para dos del viernes al lunes y cuánto cuesta?", y llevar la estancia completa (servicios, pagos, check-in y check-out) desde su ficha.

## Archivos permitidos

- `frontend-Hotel/src/app/features/reservas/**`
- Borrar `frontend-Hotel/src/app/components/{Reserva,Checkin,Checkout,ReservationService}/**`

## Qué hacer

1. **Rutas** (`reservas.routes.ts`): `''` cuadro, `nueva`, `:id` ficha, `:id/editar`.
2. **Cuadro de ocupación** (`''`): Gantt de 14 días como la maqueta (habitaciones en filas con llavero compacto y tipo; días en columnas; banda de temporada arriba con el cambio marcado; barras por reserva con el nombre del huésped, color por estado; hoy resaltado). Navegación Anterior / Hoy / Siguiente, búsqueda por huésped o número de reserva y filtro por estado. Usa `GET /api/reservations?from&to` y `GET /api/rooms` y `GET /api/seasons`. Clic en barra → ficha; clic en celda libre → `nueva?habitacion=&desde=`. En móvil (412 px): lista de reservas del rango agrupada por día en vez del Gantt.
3. **Nueva reserva** (`nueva`, y la misma pantalla para `:id/editar`):
   - Fechas de entrada y salida y huéspedes → `GET /api/reservations/availability` muestra las habitaciones libres con su precio total; al elegir una, `GET /api/reservations/quote` muestra el **desglose por noche con la temporada de cada noche** (como la ficha de la maqueta). El precio nunca se escribe a mano.
   - Huésped: buscador sobre `GET /api/clients?q=` con opción "Nuevo huésped" en un diálogo (nombre, apellido, documento, teléfono, correo, nacionalidad; 409 si el documento existe → mostrar el error en el campo).
   - Estado inicial Pendiente o Confirmada; notas. Al guardar → ficha. 409 de disponibilidad → mensaje claro y vuelve a consultar.
   - Acepta los parámetros `?habitacion&desde&hasta&cliente` del contrato de navegación.
4. **Ficha** (`:id`), como el panel de detalle de la maqueta:
   - Encabezado: número de reserva, huésped (enlace a `/huespedes/:id`), habitación con llavero, fechas y noches, insignias de estado y de pago.
   - Desglose por noche (de `quote` con `exclude_id`), servicios (tabla con cantidad, `unit_price`, subtotal; agregar servicio con `POST /api/reservations/:id/services` y quitar), pagos (fecha, método, referencia, monto; anular con `void`), y totales: alojamiento, servicios, total, pagado, **saldo** destacado.
   - Acciones según estado (`puedeTransicionar` del contrato): Confirmar, Check-in, Registrar pago (diálogo: monto prellenado con el saldo, método, referencia; 409 si supera el saldo → error en el campo), Check-out (deshabilitado con explicación si hay saldo), Cancelar (deshabilitado si hay pagos activos), Editar.
   - Abre el diálogo correspondiente si llega `?accion=cobrar|check-in|check-out`.
5. Borra las carpetas viejas indicadas cuando tu módulo las reemplace.
6. Pruebas: construcción de las filas y barras del Gantt (barras que empiezan antes del rango o terminan después), desglose mostrado desde `quote`, diálogo de pago prellenado con el saldo, check-out deshabilitado con saldo, apertura por `?accion=cobrar`.
