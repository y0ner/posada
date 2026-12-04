# Brief D-00 · Reglas comunes de la oleada 4 (documentación pública y web)

La aplicación está terminada en la rama `integra/lanzamiento` (backend, demo en el navegador y los módulos del rediseño "Tablero de llaves"). Esta oleada prepara lo que ve el público: README, web y manuales.

## Hechos (úsalos tal cual; no inventes otros)

- Nombre: **Posada**. Software de recepción para hoteles independientes de 10 a 60 habitaciones. Lee `PRODUCT.md` si existe en la raíz o en `docs/`; si no, usa estos hechos.
- Repositorio: `https://github.com/y0ner/posada`. Licencia MIT (`LICENSE`). Versión **1.0.0**.
- Demo pública: **`https://posada-hotel.vercel.app/demo/`**; web: `https://posada-hotel.vercel.app`. La demo corre entera en el navegador con datos ficticios (sin servidor), muestra sus credenciales en la pantalla de entrada y tiene "Reiniciar demo". Credenciales: `admin@posada.demo` / `demo-admin` y `recepcion@posada.demo` / `demo-recepcion` (`frontend-Hotel/src/app/core/demo/demo.contrato.ts`).
- Pila: Angular 20 + PrimeNG 20 + Tailwind 4 (frontend); Node + Express 5 + Sequelize + TypeScript (backend); SQLite por defecto, PostgreSQL o MySQL; JWT de 15 min con refresh tokens rotativos; zod; pruebas con Vitest + Supertest (backend) y Jasmine/Karma (frontend).
- Módulos: Hoy (tablero de llaves por piso, llegadas, salidas, en casa, alertas de saldo), Reservas (cuadro de ocupación de 14 días, nueva reserva con precio por noche calculado por el servidor, ficha con servicios, pagos, check-in y check-out), Habitaciones, Huéspedes, Facturación (pagos, ingresos por método, cuentas por cobrar), Catálogo (hoteles, tipos, temporadas, tarifas, servicios; solo admin) y Usuarios (solo admin). Roles: `admin` y `recepcion`.
- Reglas del negocio (ver `docs/api.md`): precio por noche según la temporada de cada noche (tarifa de la temporada y tipo, o precio base × multiplicador, o precio base); sin dobles reservas (intervalos semiabiertos: el día de salida puede ser el de llegada de otro); saldo = estancia + servicios − pagos no anulados; no hay check-out con saldo ni cancelación con pagos activos; estados PENDING → CONFIRMED → CHECKED_IN → CHECKED_OUT, o CANCELLED.
- Capturas reales (ya están en el repo): `docs/screenshots/desktop/*.png` (1440×900) y `docs/screenshots/mobile/*.png` (412×915 a 2x): `login`, `hoy`, `reservas`, `reserva-nueva`, `reserva-ficha`, `habitaciones`, `huesped`, `facturacion`, `temporadas`, `tarifas`. **Ábrelas y míralas** antes de describirlas.
- Ícono: `docs/assets/icono.svg` (lo crea el agente de la web, D-02; el README solo lo referencia).
- Documentación existente que debes enlazar, no copiar: `docs/self-hosting.md` / `docs/self-hosting.es.md`, `docs/architecture.md`, `docs/api.md`, `CONTRIBUTING.md` / `CONTRIBUTING.es.md`, `CHANGELOG.md`, `SECURITY.md`.
- Autor: Yoner Isaza (`https://github.com/y0ner`).

## Reglas

1. Toca solo los archivos de tu brief.
2. **Sin emojis**, sin banners de capsule-render, sin insignias de relleno (solo versión de la release y licencia, de shields.io). Tono sobrio y concreto, sin superlativos ("revolucionario", "potente", "integral", "de nivel empresarial").
3. Nada inventado: ni clientes, ni hoteles reales, ni métricas, ni testimonios, ni funciones que no existen (no hay limpieza de habitaciones, reservas en línea para huéspedes, pasarela de pagos, facturación electrónica ni modo oscuro). Los datos de la demo son ficticios y así se dice.
4. Revisa cada ruta de archivo o comando que escribas contra el repo (`package.json` de `backend-Hotel/` y `frontend-Hotel/`).
5. No corras `npm install`, `ng build`, `ng serve` ni `ng test`.
6. Commits sin trailers de coautoría, con mensajes en español estilo `docs(...)` / `feat(web): ...`.
