# Brief M-01 · Hoy (tablero del día)

- **Rama:** `feat/modulo-hoy` · **Lee primero:** `docs/agentes/briefs/M-00-comun.md`, `docs/diseno/tablero-llaves/hoy.html` y la sección **Tablero (Hoy)** de `docs/api.md`.
- **Objetivo:** la primera pantalla de recepción: de un vistazo, qué habitaciones están libres, quién llega, quién sale, quién está en casa y qué salidas tienen saldo.

## Archivos permitidos

- `frontend-Hotel/src/app/features/hoy/**`

## Qué hacer

1. `features/hoy/tablero.api.ts`: `GET /api/dashboard?date=` (tipos de la respuesta del contrato) y lo que necesites de `GET /api/rooms` (habitaciones con `roomtype`) para dibujar los 24 ganchos.
2. Encabezado (`ui-encabezado-pagina`) con la línea de resumen de la maqueta: `18 / 24 ocupadas (75 %)`, llegan hoy, salen hoy, fuera de servicio, ingresos del mes a la fecha.
3. **Tablero de llaves** por piso (agrupa por `floor`): un `ui-llavero` por habitación con esmalte por tipo y estado `libre | ocupada | llega | sale | fuera` calculado con los datos del tablero (llega = está en `arrivals`; sale = está en `departures` y aún `CHECKED_IN`; ocupada = en `in_house`; fuera = `available = false`); etiqueta con el apellido del huésped y subtítulo (hora o "En casa → 6 dic", o "Saldo $ 186.000" con `alerta`). Leyenda de estados y de tipos como la maqueta. Resumen por piso a la derecha ("1 libre · 1 llega · 1 sale · 5 en casa"). Clic en un llavero → la reserva correspondiente (`/reservas/:id`) o, si está libre, `/reservas/nueva?habitacion=<id>&desde=<hoy>`.
4. Paneles **Llegadas**, **Salidas** y **En casa** (con conteo), filas densas como la maqueta: llavero compacto con número, huésped, noches, saldo con `dinero`, insignia de pago y acción:
   - Llegadas: "Check-in" (confirma y llama a `ReservationService.checkIn`).
   - Salidas: si `balance > 0`, "Cobrar" (navega a `/reservas/:id?accion=cobrar`); si no, "Check-out" (confirma y llama a `checkOut`).
5. **Alertas** del contrato (salida con saldo) destacadas arriba de Salidas.
6. **Ingresos**: mes actual frente al anterior, y por método (efectivo, tarjeta, transferencia).
7. **Próximos 7 días**: tabla corta con llegadas y salidas por día.
8. Selector de fecha discreto (por defecto hoy) para mirar otro día.
9. Móvil (412 px): resumen en dos líneas, tablero de 4 llaveros por fila, paneles apilados; orden: alertas, salidas, llegadas, en casa, tablero, ingresos.
10. Pruebas: cálculo del estado de cada llavero, agrupación por piso, botón Cobrar vs Check-out según saldo, check-in llama a la API correcta.
