# Brief D-03 · Manual de usuario

- **Rama:** `docs/manual-usuario` · **Worktree:** `worktrees/posada-docs-manual-usuario`
- **Lee primero:** `docs/agentes/briefs/D-00-comun.md`, las capturas de `docs/screenshots/` (míralas una por una), los componentes de `frontend-Hotel/src/app/features/**` (`*.html`) para nombres exactos de botones, columnas y mensajes, y `docs/api.md` para las reglas.

## Archivos permitidos

- `docs/manual-usuario.md` (reescríbelo entero; el actual describe la interfaz vieja, tiene emojis e imágenes rotas `image-*.png`).

## Qué hacer

Manual en español para recepción y administración, por tareas (no por pantalla técnica):
1. Entrar (y la demo con sus credenciales), roles y qué ve cada uno; cambiar de hotel (admin).
2. **Hoy:** leer el tablero de llaves (colores y etiquetas de estado tal como aparecen), llegadas, salidas, en casa y alertas de salidas con saldo.
3. **Reservas:** cuadro de ocupación; crear una reserva (disponibilidad, precio y desglose por noche que calcula el sistema, buscar o crear huésped); confirmar, check-in, agregar servicios, registrar pagos, check-out y cancelar, con los bloqueos (sin check-out con saldo, sin cancelar con pagos activos).
4. **Habitaciones**, **Huéspedes**, **Facturación** (pagos, anular, cuentas por cobrar).
5. **Catálogo** (admin): temporadas sin solape, tarifas por temporada y tipo, multiplicador, servicios. **Usuarios** (admin).
6. En el celular: menú inferior y diferencias.
7. Preguntas frecuentes de mostrador ("¿por qué no me deja hacer el check-out?", "¿por qué el precio cambia a mitad de la estancia?", "¿por qué no aparece la habitación libre?").

Usa las capturas con rutas relativas desde `docs/` (`screenshots/desktop/hoy.png`), texto alternativo descriptivo, y nombres de botones **exactos** de los `.html` de la app. Índice al inicio. Sin emojis.

## Criterios de aceptación

- [ ] Toda imagen apunta a un archivo existente en `docs/screenshots/`; `grep -n "image-\|alt text" docs/manual-usuario.md` no devuelve nada.
- [ ] Cada nombre de botón entre comillas o en negrita aparece en algún `frontend-Hotel/src/app/**/*.html` o `*.ts`.
