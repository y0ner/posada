# Piezas compartidas (`src/app/ui/`)

Componentes standalone (`ui-*`) y pipes alineados con la maqueta **"Tablero de llaves"** y los tokens de `src/styles.css`. Todos se pueden importar de forma individual o desde `./ui`.

## Catálogo de piezas

| Pieza | Selector / Nombre | Entradas / Parámetros | Uso principal |
| :--- | :--- | :--- | :--- |
| `UiLlavero` | `ui-llavero` | `numero` (req.), `tipo` (`sencilla \| doble \| familiar \| suite`), `estado` (`libre \| ocupada \| llega \| sale \| fuera`), `tamano` (`normal \| compacto`), `etiqueta`, `subtitulo`, `alerta`, `etiquetaEstado` | Gancho y llavero esmaltado para el tablero de Hoy, Habitaciones y filas compactas de listas o Gantt. |
| `UiInsignia` | `ui-insignia` | `estado` (req.: `PENDING \| CONFIRMED \| CHECKED_IN \| CHECKED_OUT \| CANCELLED \| UNPAID \| PARTIAL \| PAID \| libre \| ocupada \| llega \| sale \| fuera`), `texto`, `punto`, `clasePunto` | Píldora de estado para reservas, pagos y disponibilidad de habitaciones. |
| `UiPanel` | `ui-panel` | `titulo`, `icono`, `conteo`, `tituloId`, slot `[acciones]` | Contenedor blanco con borde cálido y cabecera estándar de sección. |
| `UiEncabezadoPagina` | `ui-encabezado-pagina` | `titulo` (req.), `resumen` (`DatoResumen[]`), `etiquetaResumen`, slot `[acciones]` | Cabecera de módulo con título en Barlow Condensed y línea de métricas o barra de filtros. |
| `UiVacio` | `ui-vacio` | `mensaje` (req.), `icono` (`pi-inbox` por defecto) | Bloque punteado para estados vacíos y módulos en construcción. |
| `UiCampo` | `ui-campo` | `etiqueta` (req.), `forId`, `error`, `ayuda`, `requerido` | Envoltorio de control de formulario con etiqueta, ayuda y alerta de error accesible. |
| `DineroPipe` | `dinero` | `number \| string \| null \| undefined` | Formatea montos COP como `$ 240.000` (omite decimales si son cero). |
| `FechaCortaPipe` | `fechaCorta` | `string \| Date \| null \| undefined` | Formatea fechas `YYYY-MM-DD` o `Date` como `04 dic 2026` sin desplazamiento en UTC-5. |
| `FechaLargaPipe` | `fechaLarga` | `string \| Date \| null \| undefined` | Formatea fechas `YYYY-MM-DD` o `Date` como `Viernes 4 de diciembre de 2026` sin desplazamiento en UTC-5. |

## Ejemplos rápidos

```html
<ui-encabezado-pagina
  titulo="Hoy"
  [resumen]="[{ valor: '18 / 24', etiqueta: 'ocupadas' }, { valor: (18640000 | dinero), etiqueta: 'dic. a la fecha' }]"
/>

<ui-panel titulo="Tablero de llaves" icono="pi-key" conteo="(24 ganchos)">
  <ui-llavero numero="101" tipo="sencilla" estado="libre" etiqueta="Disponible" subtitulo="Libre" />
  <ui-llavero numero="304" tipo="doble" estado="sale" [alerta]="true" etiqueta="Iguarán" subtitulo="Saldo $ 186.000" />
  <ui-llavero numero="205" tipo="familiar" tamano="compacto" />
</ui-panel>

<ui-insignia estado="CONFIRMED" />
<ui-insignia estado="PARTIAL" />

<ui-campo etiqueta="Correo" forId="correo" [error]="errorCorreo()">
  <input id="correo" type="email" class="input" />
</ui-campo>

<ui-vacio mensaje="Este módulo se está construyendo" />
```
