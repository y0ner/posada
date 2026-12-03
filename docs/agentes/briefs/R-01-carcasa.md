# Brief R-01 · Carcasa del rediseño "Tablero de llaves": tema, navegación, rutas, login y piezas compartidas

- **Rama:** `feat/carcasa` · **Worktree:** `worktrees/posada-feat-carcasa`
- **Lee primero:** `AGENTS.md`, `PRODUCT.md` si existe, y la maqueta aprobada en `docs/diseno/tablero-llaves/` (**`estilos.css` completo**, `hoy.html`, `index.html` y la barra superior, el riel y el menú inferior de cualquier pantalla). Ábrela leyendo el HTML: es la referencia visual exacta.
- **Objetivo:** que el frontend tenga la cara de la maqueta aprobada (armazón nogal, acento latón, área lino, Barlow) y la estructura en la que los agentes siguientes construyen cada módulo en paralelo sin pisarse.

## Contexto (por qué)

- El usuario eligió la dirección **B "Tablero de llaves"**. Hoy el frontend usa el tema `Nora` de PrimeNG, estilos genéricos azul/gris (`src/styles.css` con `* { transition: all }`), `components/layout/{header,aside,footer}` y rutas con mayúsculas (`/Hotel/new`, `/Reserva/edit/:id`).
- Servicios y modelos ya hablan con la API nueva (`src/app/services/*`, `src/app/models/*`, `core/http/auth.interceptor.ts`). Úsalos; no los cambies.
- `@fontsource/barlow` y `@fontsource/barlow-condensed` ya están instalados (sin Google Fonts).
- El modo demo lo construye **otro agente en paralelo** en `src/app/core/demo/**`. El contrato con él ya está escrito en `src/app/core/demo/demo.contrato.ts` (`REINICIO_DEMO`, `CREDENCIALES_DEMO`) y `demo.providers.ts` (`proveedoresDemo`): **no los modifiques**, solo úsalos.
- Después de ti, un agente por módulo llena `src/app/features/<modulo>/`. Tú dejas cada módulo como un esqueleto que ya navega.

## Archivos permitidos

- `frontend-Hotel/src/styles.css`, `frontend-Hotel/src/index.html`, `frontend-Hotel/angular.json` (solo `budgets` y `styles`)
- `frontend-Hotel/src/app/app.ts`, `app.html`, `app.css`, `app.config.ts`, `app.routes.ts`, `app.spec.ts`
- `frontend-Hotel/src/app/tema/**` (**nuevo**: preset de PrimeNG)
- `frontend-Hotel/src/app/shell/**` (**nuevo**)
- `frontend-Hotel/src/app/ui/**` (**nuevo**: piezas compartidas)
- `frontend-Hotel/src/app/features/**` (**nuevo**: solo los esqueletos descritos abajo, y `features/acceso/**` completo)
- `frontend-Hotel/src/app/guards/**`
- Borrar `frontend-Hotel/src/app/components/layout/**` y `frontend-Hotel/src/app/components/auth/**`

## Qué hacer

1. **Tema:**
   - `src/styles.css`: importa `@fontsource/barlow` (400, 500, 600) y `@fontsource/barlow-condensed` (500, 600, 700), PrimeIcons y Tailwind; copia los tokens `:root` de la maqueta tal cual (`--nogal`, `--laton`, `--lino`, estados, esmaltes, tipografía, densidad, radios, sombras), la base tipográfica y los detalles del navegador (selección, barras de desplazamiento). Quita `* { transition: all }` y los estilos azules. Sin modo oscuro.
   - `src/app/tema/posada.preset.ts`: `definePreset` sobre `Aura` o `Nora` de `@primeuix/themes` con primario latón, superficies cálidas (lino) y radios de la maqueta, para que botones, tablas, diálogos, selects y toasts de PrimeNG ya salgan con esa cara. Úsalo en `app.config.ts`.
   - `index.html`: `lang="es"`, título "Posada", `theme-color` nogal, descripción corta.
2. **Carcasa** (`src/app/shell/`), igual a la maqueta:
   - Barra superior nogal: marca (icono de llave en círculo latón + "Posada"), hotel activo (nombre y ciudad; al admin un selector de hotel con `hotel-context.service.ts`), fecha de hoy en español ("Viernes 4 de diciembre de 2026"), botón latón "Nueva reserva" (navega a `/reservas/nueva`) y menú de usuario (nombre, rol, cerrar sesión).
   - Riel lateral nogal: Hoy, Reservas, Habitaciones, Huéspedes, Facturación; abajo Catálogo y Usuarios (solo admin), y el enlace activo en latón como en la maqueta.
   - Menos de 768 px: el riel desaparece y aparece el menú inferior fijo de 5 entradas de la captura móvil; el contenido deja espacio para él.
   - Si `environment.demo`: una franja fina y sobria bajo la barra superior: "Demo con datos ficticios. Los cambios se guardan solo en este navegador." y un botón "Reiniciar demo" que confirma con `ConfirmationService` y llama a `inject(REINICIO_DEMO).reiniciar()`.
   - Pie discreto dentro del área principal: "Posada · Código abierto (MIT) · Hecho por Yoner Isaza" con enlace a `https://github.com/y0ner/posada`.
3. **Rutas** (`app.routes.ts`), todas con carga diferida:
   - `''` → `hoy`; `login` (sin carcasa); el resto dentro de la carcasa con `authGuard`.
   - `hoy`, `reservas`, `habitaciones`, `huespedes`, `facturacion` con `loadChildren: () => import('./features/<m>/<m>.routes')`.
   - `catalogo` (admin) con hijas `hoteles`, `tipos`, `temporadas`, `tarifas`, `servicios`; `usuarios` (admin). Crea un `rolGuard('admin')` en `guards/`.
   - `**` → página "No encontrada" con la misma cara.
   - Deja de registrar las rutas viejas de `components/` (los agentes de módulo borrarán esas carpetas).
4. **Esqueletos de módulos** (`features/<m>/<m>.routes.ts` + una página `<m>.page.ts`): para `hoy`, `reservas`, `habitaciones`, `huespedes`, `facturacion`, `catalogo` (con las 5 hijas) y `usuarios`. Cada página muestra solo su encabezado de página con el título y el componente `ui-vacio` con "Este módulo se está construyendo". Nada más: los agentes de módulo lo llenan.
5. **Acceso** (`features/acceso/`): login con la cara de la maqueta (panel lino centrado, marca, correo, contraseña, errores del servidor en el campo). Si `environment.demo`: bajo el formulario, las dos credenciales de `CREDENCIALES_DEMO` como botones "Entrar como Administración / Recepción" que rellenan y envían. Tras entrar, a `hoy`.
6. **Piezas compartidas** (`src/app/ui/`, componentes standalone con prefijo `ui-`, documentados con un comentario corto):
   - `ui-llavero`: el llavero de la maqueta (gancho latón, óvalo con número en Barlow Condensed, esmalte por tipo `sencilla|doble|familiar|suite`, estado `libre|ocupada|llega|sale|fuera`, etiqueta y subtítulo), en tamaños normal y compacto.
   - `ui-insignia`: insignias de estado de reserva (`PENDING…CANCELLED` → Pendiente, Confirmada, En casa, Salió, Cancelada) y de pago (`UNPAID|PARTIAL|PAID` → Sin pago, Parcial, Pagada) con los colores de la maqueta.
   - `ui-panel` (panel con cabecera y título), `ui-encabezado-pagina` (título + línea de resumen de la maqueta), `ui-vacio` (estado vacío con icono y texto), `ui-campo` (etiqueta + control proyectado + error).
   - Pipes `dinero` (COP: `$ 240.000`, sin decimales si son cero) y `fechaCorta` / `fechaLarga` (español, para `YYYY-MM-DD` sin correrse de día: usa `core/utils/fecha.ts`).
   - `ui/README.md`: tabla de cada pieza con su uso.
7. **Presupuesto:** en `angular.json`, `initial` advertencia 600 kB y error 1 MB. Si el paquete inicial supera 600 kB, revisa qué se importa de entrada.
8. **Pruebas** (`*.spec.ts` junto a cada pieza): pipes (`dinero`, fechas incluida una en UTC-5), `rolGuard`, `ui-llavero` (clases según tipo y estado), carcasa (muestra Usuarios solo a admin; franja demo solo con `environment.demo`), login (rellena con credencial demo). Usa `provideHttpClient()`, `provideHttpClientTesting()` y `provideRouter([])`.

## Criterios de aceptación

- [ ] `npx tsc -p tsconfig.app.json --noEmit` y `npx tsc -p tsconfig.spec.json --noEmit` sin errores.
- [ ] `grep -rn "Nora\|components/layout\|components/auth" frontend-Hotel/src` no devuelve nada.
- [ ] Ningún color fuera de los tokens en `shell/`, `ui/` y `features/acceso/` (`grep -rnE "#[0-9a-fA-F]{6}" ` solo en `styles.css` y el preset).
- [ ] Sin emojis en la interfaz.

**Verificación permitida:** `npx tsc -p tsconfig.app.json --noEmit` y `npx tsc -p tsconfig.spec.json --noEmit` dentro de `frontend-Hotel/`. **No** corras `ng build`, `ng serve` ni `ng test` (el jefe los corre en secuencia).

## Qué se probará en el entorno real (lo hace el humano)

Abrir la app a 1366 px y a 412 px y compararla con la maqueta; entrar con las credenciales demo; navegar por todos los módulos; cerrar sesión.
