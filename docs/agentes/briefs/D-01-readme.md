# Brief D-01 · README en inglés y español

- **Rama:** `docs/readme` · **Worktree:** `worktrees/posada-docs-readme`
- **Lee primero:** `docs/agentes/briefs/D-00-comun.md`, `docs/api.md`, `docs/self-hosting.md`, `backend-Hotel/package.json`, `frontend-Hotel/package.json` y las capturas de `docs/screenshots/`.
- **Referencia de formato (solo lectura):** `~/Desktop/Projects/Neuro-Map/README.md` y `README.es.md`. Copia su estructura (cabecera centrada con ícono, título `h2`, frase `h4`, enlace fuerte a la app, dos insignias, selector de idioma, índice con `&bull;`, enlaces Website · Releases · Changelog, "Current version"), no su contenido.

## Archivos permitidos

- `README.md` (inglés, reemplázalo entero) y `README.es.md` (**nuevo**, español, mismo contenido).

## Qué hacer

Cabecera como la referencia: `docs/assets/icono.svg` (96 px), "Posada", una frase ("Front desk software for small independent hotels: today's arrivals and departures, night-by-night seasonal pricing, availability without double bookings and an always-visible balance."), "**Try the live demo**" a la demo, insignias de release (`https://img.shields.io/github/v/release/y0ner/posada?label=Release`) y licencia (`https://img.shields.io/github/license/y0ner/posada`).

Secciones (en este orden; anclas en el índice):
1. **Screenshots:** una tabla de escritorio (hoy, reservas, reserva-ficha, facturacion en 2×2) y una fila de móvil (hoy, reserva-ficha, habitaciones, huesped) con `width` fijo; texto alternativo descriptivo.
2. **Features:** viñetas cortas por módulo, desde lo que se ve en las capturas y en `docs/api.md`. Incluye las reglas que lo distinguen (precio por noche al cruzar temporadas, sin dobles reservas, saldo siempre visible, check-out bloqueado con saldo, roles).
3. **Live demo:** que corre en el navegador, datos ficticios, se guardan solo en ese navegador, "Reiniciar demo", y las dos credenciales en una tabla.
4. **Tech stack:** tabla breve frontend / backend / base de datos / pruebas.
5. **Running locally:** requisitos (Node 20+), backend (`cp .env.example .env`, `npm install`, `npm run db:migrate`, `npm run db:seed`, `npm run dev`) y frontend (`npm install`, `npm start`), con los nombres exactos de los scripts de cada `package.json`. La demo local con `npx ng serve --configuration demo`. Enlaza `docs/self-hosting.md` para producción.
6. **Project structure:** árbol corto (backend-Hotel, frontend-Hotel, docs, website).
7. **Documentation:** lista de enlaces (api, architecture, self-hosting, manual de usuario `docs/manual-usuario.md`, manual de sistemas `docs/manual-sistemas.md`).
8. **Contributing**, **Security** (enlace a SECURITY.md), **License** (MIT, © Yoner Isaza).

`README.es.md` dice lo mismo en español, con "English · Español" invertido y enlaces a `CONTRIBUTING.es.md` y `docs/self-hosting.es.md`.

## Criterios de aceptación

- [ ] `grep -nP "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]" README.md README.es.md` no devuelve nada; `grep -n "capsule-render\|hotel-and-reservations" README*.md` tampoco.
- [ ] Cada imagen y enlace relativo apunta a un archivo que existe (`docs/assets/icono.svg` lo crea D-02: es la única excepción).
- [ ] Cada comando `npm run X` existe en el `package.json` correspondiente.
