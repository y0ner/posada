# Brief H-07 · Pruebas de integración HTTP

- **Rama:** `test/http` · **Worktree:** `worktrees/posada-test-http`
- **Lee primero:** `AGENTS.md` y `docs/api.md` completo.
- **Objetivo:** que la API quede cubierta por pruebas HTTP con `supertest` contra SQLite en memoria, una por cada regla del contrato, para que la CI detecte cualquier regresión.

## Contexto (por qué)

- Hay pruebas de dominio (`tests/dominio`) y de auth sin base (`tests/auth`), pero casi ninguna HTTP.
- Ayudas existentes: `tests/helpers/app.ts` (`prepararApp()` crea la base limpia y la app) y `tests/helpers/sesion.ts` (`crearUsuarioConToken({ rol, hotelId })`).
- El jefe dejó un borrador que ya pasa en `tests/http/_borrador-humo.test.ts`: úsalo como punto de partida y repártelo en archivos por módulo; bórralo al final.
- Otro agente agrega en paralelo `GET /api/dashboard` y sus propias pruebas en `tests/http/dashboard.test.ts`: no crees ese archivo.

## Archivos permitidos

- `backend-Hotel/tests/http/**` (salvo `dashboard.test.ts`)
- `backend-Hotel/tests/helpers/datos.ts` (**nuevo**: fábricas de hotel, tipo, habitación, temporada, tarifa, cliente, servicio)

**No toques `src/`.** Si una prueba revela un error del código, déjala con `it.skip("BUG: <qué falla>", ...)` y explícalo en tu informe con la respuesta real; el jefe asignará la corrección.

## Qué hacer

1. `tests/helpers/datos.ts`: fábricas que crean por API (con token de admin) lo necesario y devuelven los cuerpos.
2. Archivos por módulo:
   - `auth.test.ts`: login correcto (sin `password` en la respuesta), clave incorrecta 401, usuario `INACTIVE` 401, refresh rota el token (el viejo ya no sirve), logout revoca, `GET /api/auth/me`, límite de 10 intentos (429 con el mensaje del contrato).
   - `usuarios.test.ts`: sin token 401; recepción 403; admin crea con roles por nombre, nunca devuelve hash (`/\$2[aby]\$/`), borrado lógico.
   - `permisos.test.ts`: recorre todas las rutas registradas en la app (pila del router de Express 5) y comprueba que cada una, salvo login, refresh y health, tiene entrada en `PERMISOS`; y que cada entrada de `PERMISOS` existe como ruta.
   - `catalogo.test.ts`: los 409 del contrato (habitación repetida, temporadas solapadas, segunda tarifa activa, documento repetido), 400 con `fields`, `DELETE` lógico 204, filtros de lista, recepción no escribe en catálogo pero sí en clientes, aislamiento: un usuario de otro hotel recibe 404.
   - `reservas.test.ts`: cotización en dos temporadas con desglose, tarifa vs multiplicador vs base, doble reserva 409, salida = llegada permitida, huéspedes sobre la capacidad 400, `PATCH` conserva servicios, transiciones inválidas 409, cancelar con pagos 409, `availability`.
   - `pagos.test.ts`: pago parcial → `PARTIAL`, pago mayor que el saldo 409, `void` sube el saldo, pago en reserva cancelada 409.
   - `estadia.test.ts`: check-in solo desde `CONFIRMED`/`PENDING`, dos check-in 409, check-out con saldo 409, check-out pagado 201, servicios con `unit_price` congelado aunque cambie el precio del servicio.
   - `errores.test.ts`: ruta inexistente 404 `{ error }`, JSON mal formado 400, cuerpo > 100kb 413, ninguna respuesta de error incluye `stack`.
3. Cada prueba prepara sus datos (no dependas del orden).

## Criterios de aceptación

- [ ] `npx tsc --noEmit` sin errores.
- [ ] `npx vitest run` en verde (las `it.skip("BUG: …")` explicadas en el informe).
- [ ] Al menos una prueba por cada regla 4xx de `docs/api.md`.

**Verificación permitida:** `npx tsc --noEmit` y `npx vitest run` dentro de `backend-Hotel/`.

## Qué se probará en el entorno real (lo hace el humano)

Nada manual: la CI corre estas pruebas en cada PR.
