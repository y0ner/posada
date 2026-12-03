# Brief M-06 · Catálogo (hoteles, tipos, temporadas, tarifas y servicios)

- **Rama:** `feat/modulo-catalogo` · **Lee primero:** `docs/agentes/briefs/M-00-comun.md`, la sección **Catálogo** y **Precio de una noche** de `docs/api.md`. No hay maqueta propia: aplica el sistema de `docs/diseno/tablero-llaves/estilos.css` (paneles, tablas densas, formularios, insignias).
- **Objetivo:** que el administrador configure el hotel y entienda de un vistazo cómo se forma el precio de cada noche.

## Archivos permitidos

- `frontend-Hotel/src/app/features/catalogo/**`
- Borrar `frontend-Hotel/src/app/components/{Hotel,TipoHabitacion,Temporada,Tarifa,Servicio}/**`

## Qué hacer

1. `catalogo.page` con pestañas (rutas hijas existentes: hoteles, tipos, temporadas, tarifas, servicios).
2. Cada pestaña: tabla densa + crear/editar en un panel lateral (`Drawer` de PrimeNG) + desactivar con confirmación. Validación como el servidor (estrellas 1–5, capacidad ≥ 1, montos ≥ 0, fin ≥ inicio, multiplicador > 0) y errores 400/409 en cada campo.
3. **Temporadas**: además de la tabla, una línea de tiempo de los próximos 12 meses con las temporadas como bandas, para ver huecos y que no se solapan (409 si se solapan → error en el campo de fechas con el nombre de la otra).
4. **Tarifas**: matriz temporada × tipo de habitación con el monto de cada celda; celda sin tarifa muestra en gris el precio que se usará (`base_price × price_multiplier`, rotulado "por multiplicador"); clic en la celda crea o edita la tarifa.
5. **Hoteles**: solo admin; recepción no entra al catálogo (ya lo bloquea la ruta).
6. Móvil: tablas como listas compactas; la matriz de tarifas con desplazamiento horizontal propio (solo ella).
7. Pruebas: construcción de la matriz (con y sin tarifa), bandas de temporadas, error 409 de solape en el campo.
