# Brief D-02 · Web pública, ícono e imagen para redes

- **Rama:** `feat/web` · **Worktree:** `worktrees/posada-feat-web`
- **Lee primero:** `docs/agentes/briefs/D-00-comun.md`, la maqueta aprobada `docs/diseno/tablero-llaves/web.html` + `estilos.css`, y las capturas de `docs/screenshots/`.

## Archivos permitidos

- `website/**` (**nuevo**)
- `docs/assets/icono.svg` (**nuevo**)

## Qué hacer

1. **`docs/assets/icono.svg`:** el emblema de la marca de la carcasa (llave sobre círculo latón `#B5893A` con borde nogal `#2C1F18`, como el logo en la esquina de las capturas), `viewBox="0 0 64 64"`, sin texto, legible a 16 px.
2. **`website/index.html` + `website/estilos.css`:** la web de la maqueta `web.html`, **autónoma** (sin rutas a `../`, sin `node_modules`, sin Google Fonts: copia de la maqueta solo los estilos que use; tipografía de sistema de respaldo `"Barlow", "Barlow Condensed", system-ui, sans-serif` está bien porque no se puede depender de fuentes externas; si quieres Barlow, copia los `woff2` desde `frontend-Hotel/node_modules/@fontsource/barlow*/files/` a `website/fuentes/`, solo latin 400/500/600 y condensed 600/700).
   - Los botones "Probar la demo" van a `/demo/` (relativo a la raíz del sitio); "Código en GitHub" a `https://github.com/y0ner/posada`.
   - Sustituye las maquetas o enlaces a `hoy.html`, `reservas.html`, etc. por **capturas reales**: copia a `website/capturas/` las que uses de `docs/screenshots/` (escritorio en el hero y en las funciones; móvil en una sección "También en el mostrador del celular" o similar), con `width`/`height` y `loading="lazy"` salvo la del hero.
   - Sección de funciones (las de D-00), sección "Demo honesta" (datos ficticios, se guardan solo en el navegador, credenciales visibles), sección "Código abierto y autoalojable" (SQLite, PostgreSQL o MySQL; enlace a `docs/self-hosting.md` en GitHub).
   - Pie: "Hecho por Yoner Isaza" con enlace a `https://github.com/y0ner`, licencia MIT, versión 1.0.0.
   - `<title>`, `meta description`, Open Graph (`og:image` = `https://posada-hotel.vercel.app/og.png`), `lang="es"`, favicon `website/favicon.svg` (copia de `docs/assets/icono.svg`).
   - Responsive a 412 px sin desbordes; contraste AA; sin emojis; sin JavaScript salvo lo mínimo para el menú móvil.
3. **`website/feature-graphic.html`:** lienzo fijo de **1280×640** (también sirve de `og.png`): fondo nogal, ícono, "Posada", la frase de la web y la captura `hoy` de escritorio recortada a la derecha con sombra. Sin texto pequeño. El jefe la convierte en PNG.

## Criterios de aceptación

- [ ] `grep -rn "\.\./\|node_modules\|googleapis\|hoy.html\|reservas.html\|hotel-and-reservations" website/` no devuelve nada.
- [ ] Toda `src`/`href` local de `website/` apunta a un archivo que existe dentro de `website/`.
- [ ] Sin emojis ni texto inventado (clientes, métricas, testimonios).
