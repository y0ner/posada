# Manual operativo para agentes de IA · Posada

Rige cómo trabajan los agentes de IA en este repositorio. Si algo de este archivo
choca con un brief, gana este archivo.

Posada es el sistema de recepción de un hotel independiente (10 a 60 habitaciones):
reservas, tarifas por temporada, check-in/out, servicios y pagos. Backend en
`backend-Hotel/` (Express 5 + Sequelize, TypeScript) y frontend en `frontend-Hotel/`
(Angular 20 + PrimeNG 20 + Tailwind 4).

## 1. Roles

| Rol | Quién | Qué hace |
|---|---|---|
| **Humano** | Yoner | Aprueba el diseño y cada oleada, autoriza los merges y prueba la app. |
| **Agente jefe** | Claude Code | Escribe los briefs, crea ramas y worktrees, revisa, corre pruebas y builds, abre los PR y fusiona a `dev` con autorización. |
| **Agentes trabajadores** | Gemini (CLI `agy`) | Implementan **una tarea por rama**, en su propio worktree, tocando solo los archivos de su brief. |

## 2. Flujo (una tarea = una rama = un PR)

1. El jefe crea el worktree desde la rama base de la oleada.
2. El trabajador recibe `docs/agentes/briefs/<ID>.md` y trabaja **solo** en su worktree.
3. El trabajador hace commits pequeños y **no hace push**.
4. El jefe revisa (sección 5), corre pruebas y build, hace push y abre el PR.
5. Si algo falla, el jefe devuelve el error exacto con archivo y línea; el trabajador corrige en la misma rama.
6. `main` solo recibe cambios después de la prueba del humano.

## 3. Contratos compartidos (no los cambies sin que el brief lo diga)

- `docs/api.md`: rutas, cuerpos, respuestas, estados y reglas de negocio.
- `backend-Hotel/src/types/express.d.ts`: `req.user` (`UsuarioSesion`).
- `backend-Hotel/src/http/errores.ts`: `HttpError` y atajos (`noEncontrado`, `conflicto`, `solicitudInvalida`).
- `backend-Hotel/src/http/validar.ts`: `validar(esquemaZod, datos)` lanza `HttpError 400` con `fields`.
- `backend-Hotel/src/http/sesion.ts`: `usuarioDe`, `esAdmin`, `hotelActivo`, `puedeVerHotel`.

En los controladores: valida con `validar(...)` y lanza `HttpError` en vez de
responder errores a mano; Express 5 pasa la excepción al manejador central. Nunca
envíes `error.message` de una excepción desconocida al cliente.

## 4. Reglas para los trabajadores

1. **Aislamiento:** solo los "Archivos permitidos" del brief. Si hace falta otro, detente y repórtalo en tu respuesta final.
2. **Sin merge, push, rebase ni cambio de rama.**
3. **Solo análisis estático:** puedes correr el comando de verificación del brief (`npx tsc --noEmit`, y `npx vitest run <tu archivo>` si el brief lo permite). **No** corras `npm install`, `ng build`, `ng test`, `ng serve` ni el servidor: no hay red y el jefe los corre uno a la vez.
4. **Sin dependencias nuevas.** Ya están instaladas: zod, helmet, express-rate-limit, umzug, sqlite3, vitest y supertest en el backend. Si necesitas otra, pídela.
5. **Código completo:** sin `TODO`/`FIXME`, sin métodos vacíos, sin `catch` que se trague errores, sin datos simulados en código de producción, sin `console.log` de depuración.
6. **Pruebas:** toda lógica nueva de negocio llega con su prueba (Vitest en `backend-Hotel/tests/`). No debilites una prueba para que pase.
7. **Formato:** no reformatees archivos enteros; el diff debe mostrar solo tu cambio. Dos espacios, comillas dobles en el backend, simples en el frontend (como ya está).
8. **Idioma:** comentarios, mensajes de error para el usuario y commits en español. Nombres de código (variables, funciones, rutas) en inglés salvo los de los contratos de la sección 3.
9. **Seguridad:** nunca devuelvas `password` ni hashes; nunca escribas secretos ni correos reales; nada de `|| 'secret'`.

### Alcance prohibido

- Pasarelas de pago reales, envío de correos o SMS, integraciones con OTA (Booking, Airbnb).
- Datos de personas reales. Los datos de prueba son ficticios.

## 5. Lista de revisión de cada PR (jefe)

1. **[Aislamiento]** Solo cambió los archivos permitidos.
2. **[Integridad]** Sin `TODO`, simulaciones en producción ni errores silenciados.
3. **[Contrato]** Coincide con `docs/api.md`.
4. **[Análisis]** `npm run typecheck` (backend) y `npx ng build` (frontend) sin errores.
5. **[Pruebas]** `npm test` en verde, con el número de pruebas.
6. **[Criterios]** Cada criterio de aceptación del brief se puede señalar en el diff.
7. **[Entorno real]** El PR dice qué debe probar el humano.
