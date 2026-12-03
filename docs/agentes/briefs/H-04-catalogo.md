# Brief H-04 · Catálogo: hoteles, habitaciones, temporadas, tarifas, servicios y clientes

- **Rama:** `feat/catalogo` · **Worktree:** `worktrees/posada-feat-catalogo`
- **Lee primero:** `AGENTS.md` y `docs/api.md` (Convenciones, Roles y **Catálogo**).
- **Objetivo:** que el catálogo valide sus datos, respete las reglas del hotel (sin habitaciones repetidas ni temporadas solapadas) y siga el contrato de rutas.

## Contexto (por qué)

- Los controladores `src/controllers/{Hotel,Room,RoomType,Season,Rate,Service,Client}.Controller.ts` crean con lo que llegue en `req.body` sin validar, responden errores a mano con `error.message` y usan rutas con mayúsculas y `/logic` (`/api/Hotels/:id/logic`). Hay rutas `/hotel/:hotelId` en vez de filtros.
- `Season` permite temporadas solapadas del mismo hotel (`findByDateRange` en `Season.Controller.ts` y el cálculo de precio quedan ambiguos). `Rate` permite dos tarifas activas para la misma temporada y tipo.
- Los montos (`Room.base_price`, `Rate.amount`, `Service.price`) son `FLOAT`. Las fechas de temporada son `DATE` con hora.
- Contratos: `src/http/errores.ts`, `src/http/validar.ts`, `src/http/sesion.ts` (`hotelActivo`, `puedeVerHotel`). Todas las rutas usan `authMiddleware` (conserva esa importación). Los permisos por rol los resuelve otro agente en `src/auth/permisos.ts`; tú solo filtras por hotel.
- Otro agente reescribe **en paralelo** reservas y pagos, y usa tus modelos solo para leer: no cambies los nombres de los campos existentes, solo sus tipos.

## Archivos permitidos

- `backend-Hotel/src/models/{Hotel,Room,RoomType,Season,Rate,Service,Client}.ts`
- `backend-Hotel/src/controllers/{Hotel,Room,RoomType,Season,Rate,Service,Client}.Controller.ts`
- `backend-Hotel/src/routes/{Hotel,Room,RoomType,Season,Rate,Service,Client}.Routes.ts`
- `backend-Hotel/src/domain/catalogo.ts` (**nuevo**, funciones puras)
- `backend-Hotel/tests/dominio/catalogo.test.ts` (**nuevo**)

## Qué hacer

1. **Modelos:**
   - `Room.base_price`, `Rate.amount` y `Service.price` → `DECIMAL(12,2)` con `get()` que devuelva `number`.
   - `Season.start_date`/`end_date` → `DATEONLY`.
   - `Rate.currency` por defecto `COP`.
   - Índice único (`hotel_id`, `number`) en `Room` y (`hotel_id`, `document`) en `Client`.
2. **`src/domain/catalogo.ts`:** `temporadasSeSolapan(a, b)` (rangos **inclusivos** `YYYY-MM-DD`) y `buscarSolape(nueva, existentes, excluirId?)`.
3. **Controladores y rutas** de `docs/api.md` → Catálogo:
   - `/api/hotels`, `/api/room-types`, `/api/rooms`, `/api/seasons`, `/api/rates`, `/api/services` y `/api/clients`, con `GET` lista, `GET /:id`, `POST`, `PATCH /:id` y `DELETE /:id` (borrado lógico, 204).
   - Filtros por query de la tabla del contrato. Quita las rutas `/hotel/:hotelId`, `/find/byDateRange` y `/logic`.
   - Valida cada cuerpo con `validar(...)` y esquemas zod: tipos, rangos (`stars` 1–5, `capacity`/`max_people` ≥ 1, montos ≥ 0, `end_date ≥ start_date`, `price_multiplier > 0`, correo válido si viene).
   - `PATCH` acepta cuerpos parciales.
   - Reglas 409: habitación repetida en el hotel, temporada que se solapa con otra activa del hotel, segunda tarifa activa para la misma (`season_id`, `roomtype_id`) y documento de cliente repetido en el hotel.
   - Recursos con `hotel_id` (rooms, seasons, clients; rates a través de su temporada; hotels por su `id`): listan con `hotelActivo(req)` y responden 404 si el registro es de otro hotel (`puedeVerHotel`). Al crear, `hotel_id` = `hotelActivo(req)` salvo que un admin lo envíe.
   - Habitaciones y tarifas incluyen `roomtype` (y `season` en tarifas).
   - Búsqueda `q` de clientes con `Op.like` en nombre, apellido, documento y correo.
   - Sin `try/catch` que responda 500 a mano: lanza `HttpError` y deja el resto al manejador central.
4. **Pruebas** (`tests/dominio/catalogo.test.ts`): solape inclusivo (mismo día cuenta), rangos contiguos (no se solapan), excluir el propio id al editar, y los esquemas zod (rechazan `stars` 6, `capacity` 0 y fechas invertidas).

## Criterios de aceptación

- [ ] `npx tsc --noEmit` sin errores.
- [ ] `npx vitest run tests/dominio/catalogo.test.ts` en verde (pruebas puras: puedes correrlas). Para probar los esquemas, expórtalos desde `src/domain/catalogo.ts`.
- [ ] `grep -rn "FLOAT\|error.message\|/logic\|/hotel/:hotelId\|byDateRange" backend-Hotel/src/{models,controllers,routes}` no devuelve nada en tus archivos.
- [ ] Cada ruta de la sección Catálogo de `docs/api.md` existe con ese método y ese camino.

**Verificación permitida:** `npx tsc --noEmit` y `npx vitest run tests/dominio/catalogo.test.ts` dentro de `backend-Hotel/`.

## Qué se probará en el entorno real (lo hace el humano)

Crear una temporada que se cruce con otra (debe negarse), crear dos habitaciones con el mismo número (debe negarse) y buscar un cliente por documento.
