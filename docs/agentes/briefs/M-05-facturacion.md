# Brief M-05 · Facturación (pagos e ingresos)

- **Rama:** `feat/modulo-facturacion` · **Lee primero:** `docs/agentes/briefs/M-00-comun.md`, `docs/diseno/tablero-llaves/facturacion.html` y la sección **Pagos** de `docs/api.md`.
- **Objetivo:** saber cuánto entró, por qué medio y qué falta por cobrar, y registrar o anular pagos sin calculadora.

## Archivos permitidos

- `frontend-Hotel/src/app/features/facturacion/**`
- Borrar `frontend-Hotel/src/app/components/Pago/**`

## Qué hacer

1. Rutas: `''` resumen y pagos.
2. Encabezado con la línea de resumen: ingresos del periodo, por método (efectivo, tarjeta, transferencia) y saldo pendiente de las reservas en casa y por llegar (suma de `balance` de `GET /api/reservations?status=CHECKED_IN` y `CONFIRMED`).
3. Filtros: periodo (este mes, mes anterior, rango), método y estado (activos / anulados).
4. Tabla de pagos como la maqueta (fecha, reserva con enlace, huésped, habitación, método, referencia, monto, estado) con totales al pie; anular con confirmación (`POST /api/payments/:id/void`).
5. **Cuentas por cobrar**: lista de reservas con `balance > 0` ordenadas por fecha de salida, con "Cobrar" → `/reservas/:id?accion=cobrar`.
6. "Registrar pago": diálogo con buscador de reserva (por número o huésped, solo con saldo), monto prellenado con el saldo, método, referencia; 409 si supera el saldo → error en el campo, como en la maqueta (`facturacion.html` muestra el error de monto).
7. Móvil: resumen en tarjetas, tabla en lista compacta.
8. Pruebas: totales por método excluyen anulados, cuentas por cobrar solo con saldo, error 409 del monto en el campo.
