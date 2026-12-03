# Brief M-00 · Reglas comunes de los módulos del rediseño (léelo antes que el tuyo)

Cada agente de la oleada 3 construye **un** módulo del frontend con la dirección aprobada **"Tablero de llaves"**. Este archivo vale para todos.

## Referencias obligatorias

- Maqueta aprobada: `docs/diseno/tablero-llaves/` (`estilos.css` y la página de tu módulo). Es la referencia visual exacta: densidad, tipografía, colores, jerarquía y versión móvil.
- Contrato de la API: `docs/api.md` (rutas, campos, filtros, errores). El servidor manda: precios, saldos, disponibilidad y estados vienen de la API, **nunca** se calculan ni se escriben a mano en el frontend.
- Piezas compartidas: `frontend-Hotel/src/app/ui/README.md` (`ui-llavero`, `ui-insignia`, `ui-panel`, `ui-encabezado-pagina`, `ui-vacio`, `ui-campo`, pipes `dinero`, `fechaCorta`, `fechaLarga`). Úsalas; no dupliques.
- Tokens: `frontend-Hotel/src/styles.css` (`--nogal`, `--laton`, `--lino`, estados, esmaltes, `--alto-fila`…). PrimeNG ya tiene el tema (`src/app/tema/posada.preset.ts`).
- Servicios y modelos: `frontend-Hotel/src/app/services/*` y `src/app/models/*` (ya hablan con la API v1). **Son de solo lectura para ti**: si te falta una llamada, crea un servicio local en tu carpeta (`features/<m>/<m>.api.ts`) con `HttpClient` y `${environment.apiUrl}`.
- `PRODUCT.md` si existe: usuarios (recepción en turno largo, administración), principios ("Hoy primero", "el número siempre es correcto", "una pantalla por pregunta", "demo honesta").

## Reglas

1. Toca solo los archivos de tu brief. Nada fuera de tu carpeta salvo lo que tu brief nombre.
2. Componentes standalone, señales (`signal`, `computed`) y `ChangeDetectionStrategy.OnPush`; formularios reactivos tipados.
3. Cada vista tiene sus cuatro estados: cargando (esqueleto sobrio, no spinner a pantalla completa), vacío (`ui-vacio`), error (mensaje del servidor `error.error?.error` y, en formularios, `fields` en cada `ui-campo`) y con datos.
4. Acciones que cambian dinero o estado (cobrar, check-in, check-out, cancelar, anular) piden confirmación con `ConfirmationService` y muestran el resultado con `MessageService` (toast). Tras la acción, recarga los datos desde la API.
5. Español en toda la interfaz. Dinero con `dinero`, fechas con `fechaCorta`/`fechaLarga` (nunca `date` de Angular sobre `YYYY-MM-DD`). Estados con `ui-insignia`.
6. Solo colores de los tokens (`var(--…)`); ningún hexadecimal en tu carpeta. Sin emojis. Sin `console.log`, `any` ni `TODO`.
7. Responsive: a 1366 px como la maqueta; a 412 px sin desbordes horizontales (tablas → listas o tarjetas compactas, columnas que se apilan), áreas táctiles ≥ 44 px. La carcasa ya trae el menú inferior en móvil.
8. Accesible: etiquetas en cada control, `aria-label` en botones de solo icono, foco visible, orden lógico.
9. La demo corre en el navegador con datos ficticios (`core/demo/`); tu módulo debe funcionar igual con la demo y con el servidor real porque los dos responden el mismo contrato.
10. Pruebas `*.spec.ts` de tu módulo (Jasmine + TestBed con `provideHttpClient()`, `provideHttpClientTesting()`, `provideRouter([])`, `MessageService`, `ConfirmationService`): al menos la lógica de presentación (agrupaciones, filtros, textos de estado) y una prueba por acción principal con `HttpTestingController`.
11. Al terminar, si tu brief lo indica, borra las carpetas viejas de `src/app/components/` que tu módulo reemplaza.

## Enlaces entre módulos (contrato de navegación)

- Nueva reserva: `/reservas/nueva` (acepta `?habitacion=<id>&desde=YYYY-MM-DD&hasta=YYYY-MM-DD&cliente=<id>`).
- Ficha de reserva: `/reservas/:id`. Con `?accion=cobrar` abre directamente el diálogo de pago; con `?accion=check-in` o `?accion=check-out`, la confirmación de esa acción.
- Huésped: `/huespedes/:id`. Habitación: `/habitaciones/:id`.

## Verificación permitida

`npx tsc -p tsconfig.app.json --noEmit` y `npx tsc -p tsconfig.spec.json --noEmit` dentro de `frontend-Hotel/`. **No** corras `ng build`, `ng serve`, `ng test` ni `npm install` (el jefe los corre en secuencia y te devolverá capturas si algo no se ve bien).

## Informe final

Archivos, decisiones, cómo cumpliste cada punto, y dudas o riesgos.
