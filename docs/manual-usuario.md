# Manual de usuario de Posada

Guía operativa por tareas para recepción y administración. Posada es el sistema de recepción para hoteles independientes de 10 a 60 habitaciones: operación del día, cuadro de ocupación, reservas, habitaciones, huéspedes, pagos y configuración de temporadas y tarifas.

## Índice

1. [Entrar al sistema, roles y cambio de hotel](#1-entrar-al-sistema-roles-y-cambio-de-hotel)
2. [Operación del día en Hoy](#2-operación-del-día-en-hoy)
3. [Reservas: del cuadro de ocupación al check-out](#3-reservas-del-cuadro-de-ocupación-al-check-out)
4. [Habitaciones, huéspedes y facturación](#4-habitaciones-huéspedes-y-facturación)
5. [Configuración de catálogo y usuarios (solo administración)](#5-configuración-de-catálogo-y-usuarios-solo-administración)
6. [Uso en el celular](#6-uso-en-el-celular)
7. [Preguntas frecuentes de mostrador](#7-preguntas-frecuentes-de-mostrador)

---

## 1. Entrar al sistema, roles y cambio de hotel

### Iniciar sesión y usar la demo pública

Al abrir Posada aparece la pantalla **Iniciar sesión**.

![Pantalla de inicio de sesión de Posada con formulario de acceso y botones de la demo](screenshots/desktop/login.png)

Para ingresar con una cuenta del hotel:

1. Escribe tu dirección en **Correo electrónico**.
2. Escribe tu clave en **Contraseña**.
3. Haz clic en **Entrar**.

Si estás probando la demo pública en línea (`https://posada-hotel.vercel.app/demo/`), toda la operación corre en tu navegador con datos ficticios de ejemplo (sin servidor). Debajo del formulario tienes dos accesos directos:

- **Entrar como Administración** (equivale a `admin@posada.demo` / `demo-admin`).
- **Entrar como Recepción** (equivale a `recepcion@posada.demo` / `demo-recepcion`).

Mientras la demo esté activa verás una franja superior con el aviso *"Demo con datos ficticios. Los cambios se guardan solo en este navegador."* y el botón **Reiniciar demo**, que borra tus cambios locales y restaura los datos iniciales tras confirmar en **Reiniciar**.

> Nota: Posada no tiene registro público de cuentas. Si necesitas un usuario nuevo, debe crearlo una persona con rol de administración desde **Usuarios**.

### Roles y qué ve cada uno

El menú lateral izquierdo muestra las secciones habilitadas según tu rol:

| Rol | Secciones visibles | Qué puede hacer |
| :--- | :--- | :--- |
| **Recepción** (`recepcion`) | **Hoy**, **Reservas**, **Habitaciones**, **Huéspedes**, **Facturación** | Atender la operación diaria de su hotel asignado: consultar el tablero, crear y gestionar reservas, registrar huéspedes, hacer check-in y check-out, agregar servicios y registrar o anular pagos. |
| **Administrador** (`admin`) | Todo lo anterior más **Catálogo** y **Usuarios** | Todo lo que hace recepción, además de cambiar entre hoteles, administrar hoteles, tipos de habitación, temporadas, tarifas, servicios y cuentas de usuario. |

En la barra superior derecha también cuentas con el acceso rápido **Nueva reserva** y el menú de tu perfil (con tu nombre y rol), desde donde puedes elegir **Cerrar sesión**.

### Cambiar de hotel (solo administración)

Si administras más de una sede en Posada, tienes tres formas de cambiar el hotel activo:

1. Desde el selector desplegable de **Hotel activo** en la barra superior izquierda (junto a la marca Posada).
2. Abriendo el menú de usuario en la esquina superior derecha y eligiendo la sede bajo la sección **Hotel activo**.
3. Entrando a **Catálogo** > **Hoteles** y haciendo clic en **Usar** en la fila de la sede con la que quieres trabajar.

Al cambiar de hotel, **Hoy**, **Reservas**, **Habitaciones**, **Huéspedes**, **Facturación**, **Temporadas** y **Tarifas** se actualizan automáticamente para mostrar únicamente los datos de esa sede.

---

## 2. Operación del día en Hoy

La pantalla **Hoy** es la vista inicial al abrir turno. Resume la ocupación, el tablero físico de llaves por piso y las listas de llegadas, salidas y huéspedes en casa para la fecha elegida.

![Vista de Hoy en escritorio con tablero de llaves por piso, indicadores del día y paneles operativos](screenshots/desktop/hoy.png)

En la esquina superior derecha puedes cambiar el campo **Fecha** para revisar otro día (pasado o futuro). Cuando consultas una fecha distinta a la actual, aparece el botón **Hoy** para volver al día en curso.

Debajo del título se muestra la barra de indicadores del día: habitaciones ocupadas sobre el total y porcentaje de ocupación, cuántas **llegan hoy**, cuántas **salen hoy**, cuántas están **fuera de servicio** y los ingresos acumulados del mes a la fecha.

### Leer el tablero de llaves

El panel **Tablero de llaves** organiza todas las habitaciones activas por piso. El color del borde o relleno del óvalo identifica el **tipo de habitación** (`Sencilla` en azul, `Doble` en verde, `Familiar` en terracota y `Suite` en ciruela), mientras que la forma del llavero indica el estado del día:

| Estado en la leyenda | Cómo se ve el gancho | Qué significa y qué hace al hacer clic |
| :--- | :--- | :--- |
| **Libre** | Óvalo sólido del color del tipo de habitación, con etiqueta `Disponible` / `Libre`. | La llave está colgada y la habitación está lista hoy. Al hacer clic abre **Nueva reserva** con esa habitación y fecha preseleccionadas. |
| **Ocupada** | Contorno punteado blanco con un punto del color del tipo de habitación y texto `En casa` con fecha de salida. | Hay un huésped alojado que no sale hoy. Al hacer clic abre la ficha de la reserva. |
| **Llega hoy** | Óvalo sólido del color del tipo con la placa inferior **Llega hoy**, apellido y número de reserva. | Tiene una llegada prevista para hoy (en estado `Pendiente` o `Confirmada`). Al hacer clic abre la ficha de la reserva. |
| **Sale hoy** | Contorno punteado rojo (y número rojo si tiene saldo pendiente). | El huésped alojado tiene salida programada hoy. Si tiene saldo pendiente, muestra `Saldo $ ...` en rojo debajo del apellido. Al hacer clic abre la ficha de la reserva. |
| **Fuera de servicio** | Óvalo gris sólido con el texto `Mant.` y subtítulo `Fuera serv.` / `No disponible`. | Habitación deshabilitada operativamente (no recibe reservas). Al hacer clic abre la ficha de la habitación. |

Al pasar el cursor sobre cualquier llavero verás una tarjeta flotante con la capacidad, el nombre completo del huésped, las fechas o el estado de pago.

### Atender llegadas, salidas, en casa y alertas de saldo

Debajo del tablero encontrarás los paneles de trabajo del turno:

1. **Salidas con saldo pendiente** (panel con borde rojo y etiqueta **Atención**): aparece automáticamente cuando hay huéspedes con salida hoy cuyo saldo es mayor a cero. Como Posada no permite cerrar una estancia con deuda, cada fila ofrece el botón **Cobrar** para ir directo a la ficha de la reserva y registrar el pago faltante.
2. **Llegadas**: lista las reservas con entrada en la fecha seleccionada. Muestra las noches, el saldo o la insignia **Pagada** y el botón **Check-in** (que pide confirmación con **Hacer check-in**). Si la habitación todavía tiene un huésped anterior sin check-out registrado en el día, el botón **Check-in** aparece deshabilitado hasta que se registre esa salida. Si el huésped ya entró, verás la insignia **En casa**.
3. **Salidas**: lista las salidas del día. Si la reserva tiene saldo pendiente muestra **Cobrar**; si el saldo ya está en cero muestra **Check-out** (confirma con **Hacer check-out**); cuando la salida se completa aparece la insignia **Salió**.
4. **En casa**: muestra las estancias en curso (las primeras 5 a la vista y el resto en un bloque desplegable con las habitaciones restantes). Desde ahí puedes ir al cuadro completo con **Cuadro** o abrir cada reserva con **Abonar** (si tiene saldo) o **Detalle**.
5. **Ingresos** y **Próximos 7 días**: en la parte inferior ves el total cobrado en el mes frente al mes anterior (desglosado en **Efectivo**, **Tarjeta** y **Transferencia**, con enlace a **Facturación**) y una tabla con el conteo de llegadas y salidas proyectadas para la semana siguiente.

---

## 3. Reservas: del cuadro de ocupación al check-out

### Usar el cuadro de ocupación

En **Reservas** verás el **Cuadro de ocupación (14 días)** con una fila por cada habitación activa y una columna por cada día de la quincena.

![Cuadro de ocupación de 14 días en escritorio con barras de reserva por estado y bandas de temporada](screenshots/desktop/reservas.png)

- Usa **Anterior**, el botón central con la fecha de hoy y **Siguiente** para moverte por quincenas de 14 días.
- En la parte superior de las columnas se muestran las bandas de **temporada** configuradas (las temporadas altas resaltan visualmente el cambio de tarifa).
- Usa el buscador superior (*Buscar reserva (#R-12) o huésped…*) y el selector de estado (**Todos los estados**, **Confirmada**, **En casa**, **Pendiente**, **Salió**, **Cancelada**) para filtrar. Si un filtro deja la vista vacía, puedes restablecerlo con **Limpiar filtros**.
- Haz clic sobre cualquier barra de reserva para abrir su ficha, o haz clic sobre una celda blanca vacía para iniciar una reserva desde esa habitación y fecha.

Cada barra tiene un color según su estado: **En casa**, **Confirmada**, **Pendiente**, **Sale hoy con saldo**, **Salió** o **Fuera de servicio** (fila bloqueada).

### Crear una reserva paso a paso

Haz clic en **Nueva reserva** (en la barra superior, en **Reservas** o desde una celda/gancho libre).

![Formulario de nueva reserva con fechas, habitaciones disponibles, huésped titular y desglose por noche](screenshots/desktop/reserva-nueva.png)

Completa los cuatro pasos en orden:

1. **1. Fechas y huéspedes**: indica **Fecha de entrada**, **Fecha de salida** y cantidad de **Huéspedes**. El sistema valida que la salida sea posterior a la entrada y muestra las noches de la estancia.
2. **2. Habitación disponible**: Posada consulta al servidor y lista únicamente las habitaciones activas que están operativamente disponibles, tienen capacidad suficiente para la cantidad de huéspedes y no se cruzan con otra reserva en esas fechas. Cada tarjeta muestra el precio total calculado para la estancia. Haz clic en la habitación deseada.
3. **3. Huésped titular**: busca al cliente por nombre, documento o correo en el listado y haz clic sobre él para seleccionarlo. Si aún no está registrado, haz clic en **Nuevo huésped** (o **Crear nuevo huésped** cuando no hay coincidencias) para abrir la ventana emergente, llenar **Nombre**, **Apellido**, **Documento**, **Teléfono**, **Correo electrónico** y **Nacionalidad**, y pulsar **Guardar huésped**.
4. **4. Desglose por noche y confirmación**: al elegir habitación, el panel derecho muestra la tabla calculada por el sistema con cada **Noche**, la **Temporada aplicada** y la **Tarifa noche**, además del **Total alojamiento**. Elige el **Estado inicial** (**Pendiente** o **Confirmada**), añade **Notas de recepción** si hace falta y haz clic en **Confirmar y crear reserva**.

Si necesitas regresar sin guardar, usa **Volver al cuadro**.

### Gestionar la ficha de una reserva

Al abrir una reserva verás su número (por ejemplo `#R-25`), el enlace al huésped, sus insignias de estado y de pago, el desglose noche a noche, los consumos de servicios, el resumen económico y el historial de pagos.

![Ficha completa de una reserva con botones de operación, desglose por noche, servicios, totales y pagos](screenshots/desktop/reserva-ficha.png)

El ciclo de estados de una reserva es: `Pendiente` → `Confirmada` → `En casa` → `Salió`, o `Cancelada` (solo desde `Pendiente` o `Confirmada`).

Según el estado actual de la reserva, dispones de estas acciones en la cabecera de la ficha:

- **Editar**: visible únicamente mientras la reserva está en **Pendiente** o **Confirmada**. Permite cambiar fechas, habitación, cantidad de huéspedes, titular o notas (guarda con **Guardar cambios**). Al editar, el sistema recalcula el alojamiento y conserva los servicios ya agregados.
- **Confirmar**: disponible cuando está en **Pendiente**. Confirma con **Confirmar** en el diálogo para pasarla a **Confirmada**.
- **Check-in**: disponible desde **Pendiente** o **Confirmada**. Pide confirmación con **Hacer check-in** y cambia la reserva a **En casa**.
- **Agregar servicios**: en el bloque **Servicios de la reserva** (disponible mientras la reserva no esté **Cancelada** ni **Salió**), elige un ítem en **Agregar servicio**, indica la cantidad en **Cant.** y haz clic en **Agregar**. El sistema guarda el precio unitario vigente en ese momento y actualiza el total y el saldo pendiente. Para retirar un consumo cargado por error, haz clic en **Quitar** y confirma en **Quitar**.
- **Registrar pago**: disponible mientras la reserva no esté **Cancelada** y tenga saldo mayor a cero. En la ventana que se abre, verifica el saldo, escribe el **Monto a cobrar** (no puede superar el saldo pendiente), selecciona el **Método de pago** (**Efectivo**, **Tarjeta** o **Transferencia**), agrega una **Referencia (opcional)** y haz clic en **Confirmar pago**.
- **Anular** un pago: en la tabla **Pagos registrados**, cualquier pago con estado `Activo` tiene el botón **Anular** (confirma con **Anular pago**). Al anularlo, el pago queda como `Anulado` y el saldo pendiente de la reserva vuelve a subir.
- **Check-out**: disponible cuando la reserva está en **En casa** y su **Saldo pendiente** es `$ 0`. Confirma con **Hacer check-out** para liberar la habitación y pasar la reserva a **Salió**.
- **Cancelar**: disponible solo en **Pendiente** o **Confirmada**, siempre que no existan pagos activos. Confirma con **Cancelar reserva** para liberar las fechas.

### Bloqueos operativos importantes

- **Sin check-out con saldo pendiente**: si la reserva debe dinero (por ejemplo, tras agregar un servicio o por un abono parcial), el botón **Check-out** queda deshabilitado y verás un aviso indicando el monto por cobrar. Primero registra el pago hasta dejar el saldo en cero.
- **Sin cancelar con pagos activos**: si la reserva tiene pagos en estado `Activo`, el botón **Cancelar** aparece deshabilitado con el aviso *"Cancelación deshabilitada mientras existan pagos activos en la reserva."* Si realmente necesitas cancelarla, primero debes **Anular** sus pagos activos.
- **Sin edición después del check-in**: una vez la reserva pasa a **En casa**, **Salió** o **Cancelada**, el botón **Editar** desaparece; sí puedes seguir cargando servicios y pagos mientras esté **En casa**.

---

## 4. Habitaciones, huéspedes y facturación

### Habitaciones

El módulo **Habitaciones** permite consultar el inventario operativo del hotel en dos vistas intercambiables desde la cabecera: **Tablero** (ganchos por piso) y **Tabla**.

![Vista de Habitaciones en modo Tablero con filtros por estado, tipo y piso](screenshots/desktop/habitaciones.png)

- Puedes filtrar con las pastillas de estado (**Todas**, **Libres**, **Ocupadas**, **Llegan hoy**, **Salen hoy**, **Fuera de servicio**) y con los selectores de tipo y piso. Para quitar todos los filtros haz clic en **Limpiar** (o **Limpiar filtros** si no hay resultados).
- En la vista **Tabla** ves número, piso, tipo, capacidad, precio base, estado de hoy, próxima llegada y botones directos para **Reservar** (si está libre), **Ver reserva** (si tiene reserva actual), **Detalle** y, para administración, **Editar**.
- Al abrir una habitación (haciendo clic en su llavero o en **Detalle**), ves sus datos, la **Reserva actual**, **Próximas reservas** (con botón **Ver ficha**) y el desplegable **Historial de estadías anteriores**. Desde ahí puedes crear una **Nueva reserva** para esa habitación.
- **Acciones de administración en Habitaciones**: crear habitaciones con **Nueva habitación** (llenando número único por hotel, piso, tipo, capacidad, precio base en COP, disponibilidad operativa y descripción, y guardando con **Crear habitación**), modificarlas con **Editar** (**Guardar cambios**), ponerlas o sacarlas de mantenimiento con **Marcar fuera de servicio** / **Marcar disponible**, o inactivarlas lógicamente con **Desactivar**.

### Huéspedes

En **Huéspedes** tienes el directorio de clientes del hotel con buscador por nombre, documento o correo, filtro por nacionalidad y paginación (**Anterior** y **Siguiente**). La tabla muestra su última estancia y su estado actual (`En casa`, `Con reserva` o `Sin reserva`).

![Ficha de un huésped con datos de contacto, resumen financiero acumulado e historial de estancias](screenshots/desktop/huesped.png)

- Para registrar un cliente nuevo, haz clic en **Registrar huésped**, completa **Nombre**, **Apellido**, **Documento** (único dentro del hotel), **Nacionalidad**, **Teléfono** y **Correo electrónico**, y guarda con **Registrar huésped**.
- Al abrir un huésped con **Ver ficha**, ves sus datos de contacto, su **Resumen financiero** (suma de **Total en estancias**, **Total pagado** y **Saldo pendiente** de todas sus reservas no canceladas) y la tabla de **Estancias** con enlace **Ver reserva**.
- Desde la ficha puedes volver al directorio con **Volver**, modificar sus datos con **Editar**, crearle una **Nueva reserva** con el titular precargado o retirarlo de los listados activos con **Desactivar** (conservando el historial de sus reservas).

### Facturación

El módulo **Facturación** centraliza los ingresos del hotel, el historial de pagos y las cuentas pendientes de cobro.

![Pantalla de Facturación con resumen por método de pago, tabla de pagos del periodo y cuentas por cobrar](screenshots/desktop/facturacion.png)

1. **Seleccionar periodo**: en el selector superior elige **Este mes**, **Mes anterior** o **Rango personalizado** (ingresa **Desde**, **Hasta** y pulsa **Aplicar rango**).
2. **Resumen por método**: las tarjetas muestran el recaudo activo del periodo en **Transferencia**, **Tarjeta**, **Efectivo** y el total general.
3. **Pagos del periodo**: filtra la tabla por método (**Todos**, **Transferencia**, **Tarjeta**, **Efectivo**) y por estado (**Todos**, **Activos**, **Anulados**). Si necesitas revertir un cobro mal registrado, haz clic en **Anular** y confirma con **Sí, anular**. El pago pasa a `Anulado` y el saldo pendiente de la reserva vuelve a subir.
4. **Registrar un pago desde Facturación**: haz clic en **Registrar pago**. En la ventana emergente busca la reserva con saldo por número o nombre de huésped, verifica el resumen, elige el **Método de pago**, confirma el **Monto a recibir (COP)**, añade una referencia opcional y pulsa **Registrar pago**.
5. **Cuentas por cobrar**: en el panel inferior aparecen todas las reservas activas o pasadas no canceladas que aún tienen saldo pendiente, ordenadas con su fecha de salida. Haz clic en **Cobrar** para abrir la reserva directamente en el diálogo de pago. Si hay más de 10 cuentas, usa **Ver todas** / **Ver menos** para expandir la lista.

---

## 5. Configuración de catálogo y usuarios (solo administración)

Las secciones **Catálogo** y **Usuarios** del menú lateral están disponibles únicamente para el rol **Administrador**.

### Catálogo

Al entrar a **Catálogo** verás cinco pestañas en la parte superior: **Hoteles**, **Tipos**, **Temporadas**, **Tarifas** y **Servicios**.

#### Hoteles y Tipos de habitación

- **Hoteles**: crea sedes con **Nuevo hotel** (nombre, dirección, ciudad, país, teléfono y estrellas de 1 a 5; guarda con **Crear hotel**). Puedes editar con **Editar**, cambiar de sede activa con **Usar** o inactivar con **Desactivar** sin perder el historial.
- **Tipos**: define las categorías de habitación con **Nuevo tipo** (nombre, capacidad máxima en personas, casilla **Incluye desayuno en la estadía** y descripción; guarda con **Crear tipo**). La vista permite filtrar por desayuno (**Todos**, **Con desayuno**, **Sin desayuno**), editar con **Editar** y retirar con **Desactivar**.

#### Temporadas (sin solape y con multiplicador)

Las temporadas definen rangos de fechas con un multiplicador de precio para el hotel activo.

![Pantalla de Temporadas con línea de tiempo de 12 meses, huecos detectados y tabla de temporadas](screenshots/desktop/temporadas.png)

- La **Línea de tiempo · próximos 12 meses** muestra las bandas configuradas según su multiplicador: Descuento (`< 1×`), Estándar (`1×`), Alta (`> 1×`) y los tramos en blanco como **Hueco sin temporada (precio base)**.
- Para crear una temporada haz clic en **Nueva temporada** o haz clic directamente en un botón de los **Huecos detectados** para prellenar las fechas de inicio y fin. Ingresa el nombre, **Fecha de inicio**, **Fecha de fin**, **Multiplicador de precio** (mayor a 0; por ejemplo `1` para base o `1.3` para +30 %) y pulsa **Crear temporada**.
- **Regla de no solape**: las fechas de inicio y fin son inclusivas, y **dos temporadas activas de un mismo hotel no pueden solaparse** ni siquiera por un día. Si las fechas se cruzan con otra temporada activa, el sistema rechaza el guardado con el aviso de conflicto y marca el campo para que ajustes el rango.
- Puedes hacer clic sobre una banda de la línea de tiempo o usar **Editar** en la tabla inferior para modificarla (**Guardar cambios**), o retirarla con **Desactivar**.

#### Tarifas (matriz por temporada y tipo)

En **Tarifas** defines precios fijos por noche para cada combinación de temporada y tipo de habitación.

![Matriz de precios por noche temporada por tipo y listado de tarifas configuradas](screenshots/desktop/tarifas.png)

- La **Matriz de precios por noche (temporada × tipo)** cruza cada **Tipo de habitación** con cada temporada activa:
  - Las celdas con borde dorado muestran una **tarifa fija configurada** y si es `Reembolsable` o `No reembolsable`.
  - Las celdas con borde punteado muestran el cálculo automático **por multiplicador** (`precio base de la habitación × multiplicador de la temporada`).
- Haz clic en cualquier celda de la matriz para editar la tarifa fija existente o para crear una nueva ya prellenada con la temporada y el tipo de esa casilla. También puedes usar el botón **Nueva tarifa** (guarda con **Crear tarifa**).
- **Regla de tarifa única por par**: solo puede existir **una tarifa activa por combinación de temporada y tipo de habitación**. Si intentas crear una segunda para el mismo par, el sistema mostrará un error de conflicto.
- Para volver a usar el cálculo automático por multiplicador en una combinación, abre la tarifa o búscala en **Tarifas configuradas** y pulsa **Desactivar**.

#### Servicios

En **Servicios** administras los consumos adicionales que recepción puede cargar a una reserva (desayunos, lavandería, traslados, etc.).

- Filtra por categoría con las pastillas superiores o usa el buscador.
- Crea servicios con **Nuevo servicio** indicando nombre, categoría opcional, **Precio (COP)** y descripción (**Crear servicio**).
- Edita con **Editar** (**Guardar cambios**) o retira con **Desactivar** (los consumos ya cargados en reservas conservan su registro histórico y su precio unitario).

### Usuarios

En **Usuarios** gestionas las cuentas de acceso del personal:

- Filtra por rol (**Todos los roles**, **Administrador**, **Recepción**), por estado (**Activos**, **Inactivos**, **Todos**) o busca por nombre, correo u hotel.
- Haz clic en **Nuevo usuario** para abrir el panel lateral: ingresa **Nombre de usuario**, **Correo electrónico**, **Contraseña** (mínimo 8 caracteres), asigna el **Hotel** y marca uno o más **Roles**, luego guarda con **Crear usuario**.
- Al usar **Editar**, puedes cambiar nombre, correo, hotel, roles o **Estado de la cuenta** (`Activo` / `Inactivo`). Si dejas la contraseña vacía, se mantiene la actual.
- Para revocar el acceso de inmediato usa **Desactivar**. Por seguridad, no puedes desactivar tu propia cuenta ni cambiar tu propio estado desde este formulario.

---

## 6. Uso en el celular

Posada adapta su interfaz a pantallas móviles manteniendo toda la operación diaria disponible desde el teléfono.

![Pantalla Hoy en celular con menú inferior de cinco accesos y alertas de saldo](screenshots/mobile/hoy.png)

![Agenda diaria de Reservas en celular](screenshots/mobile/reservas.png)

![Tablero de llaves de Habitaciones en celular con filtros colapsables](screenshots/mobile/habitaciones.png)

Diferencias principales respecto a la versión de escritorio:

- **Menú inferior fijo**: la barra lateral izquierda desaparece y se reemplaza por una barra inferior con cinco accesos directos: **Hoy**, **Reservas**, **Habitaciones**, **Huéspedes** y **Facturación**.
- **Barra superior compacta**: muestra la marca, el nombre del hotel activo, un botón cuadrado `+` para abrir **Nueva reserva** y el icono de usuario en la esquina superior derecha.
- **Opciones de administración en el menú de usuario**: si tienes rol **Administrador**, el cambio de **Hotel activo**, los enlaces a **Catálogo** y **Usuarios**, y la opción **Cerrar sesión** se abren tocando el icono de usuario arriba a la derecha.
- **Agenda diaria en Reservas**: en lugar de la tabla Gantt horizontal de 14 días, el módulo **Reservas** presenta las reservas agrupadas día por día como tarjetas con sus insignias de estado y pago; la navegación con **Anterior**, **Hoy** y **Siguiente** funciona igual.
- **Filtros colapsables y tablas en tarjetas**: en **Habitaciones**, los filtros de estado, tipo y piso se despliegan tocando el botón **Filtros**; en **Huéspedes**, **Facturación** y fichas de detalle, las tablas se apilan en formato tarjeta para evitar desplazamiento incómodo; en **Tarifas**, la matriz mantiene fija la columna **Tipo de habitación** para deslizar horizontalmente las temporadas; y en **Temporadas**, la línea de tiempo abrevia los meses a su inicial.

---

## 7. Preguntas frecuentes de mostrador

### ¿Por qué no me deja hacer el check-out?

Posada exige que la reserva esté en estado **En casa** y tenga **Saldo pendiente** igual a `$ 0` antes de completar la salida. Si el botón **Check-out** aparece deshabilitado (o en **Hoy** ves el botón **Cobrar** en rojo en lugar de **Check-out**), revisa el **Resumen económico** de la reserva: puede faltar un abono final, haberse agregado un servicio adicional después del último pago o haberse anulado un pago previo. Registra el pago por el saldo restante con **Registrar pago** (o **Cobrar**) y luego haz el check-out.

### ¿Por qué el precio cambia a mitad de la estancia?

En Posada el precio de alojamiento se calcula **noche por noche**, no con una tarifa única para toda la reserva. Cada noche toma el precio de la temporada activa que cubre esa fecha según la siguiente prioridad:

1. Si la noche cae dentro de una temporada activa y existe una tarifa fija configurada para esa temporada y el tipo de habitación, se aplica ese monto.
2. Si existe temporada activa pero no hay tarifa fija para ese tipo de habitación, se multiplica el **Precio base** de la habitación por el **Multiplicador** de la temporada.
3. Si esa noche no cae en ninguna temporada activa, se cobra el **Precio base** de la habitación.

Por ejemplo, en una estancia del 11 al 16 de diciembre donde la temporada alta inicia el 14 de diciembre, las noches del 11, 12 y 13 usan la tarifa de temporada media y las noches del 14 y 15 usan la tarifa de temporada alta. Puedes verificar esto en la tabla **Desglose por noche** antes de crear la reserva y en su ficha.

### ¿Por qué no aparece la habitación libre?

Cuando buscas disponibilidad en **Nueva reserva** (o al editar una reserva), una habitación no aparecerá disponible si cumple cualquiera de estas condiciones:

1. Tiene otra reserva en estado **Pendiente**, **Confirmada** o **En casa** que se cruza con alguna noche del rango elegido. Recuerda que los intervalos son semiabiertos: si una reserva sale el día 10 y la nueva entra el día 10, sí es posible reservarla; si se cruza al menos una noche, no aparece.
2. La cantidad de **Huéspedes** ingresada supera la **Capacidad** de la habitación o la **Capacidad máxima** de su tipo de habitación.
3. La habitación fue marcada **Fuera de servicio** (por mantenimiento) o fue desactivada.

### ¿Por qué está deshabilitado el botón Cancelar en una reserva?

Solo se pueden cancelar reservas en estado **Pendiente** o **Confirmada** que **no tengan pagos activos**. Si el huésped realizó un abono previo, el botón **Cancelar** queda bloqueado hasta que entres a **Pagos registrados** y pulses **Anular** sobre los pagos activos (si corresponde devolver o reversar el movimiento según la política del hotel). Una vez el huésped ya hizo check-in (**En casa**) o check-out (**Salió**), la reserva tampoco puede cancelarse.

### ¿Por qué no me deja hacer check-in en una llegada de hoy?

Si en **Hoy** > **Llegadas** el botón **Check-in** está deshabilitado y el subtítulo indica que la habitación aún tiene una salida pendiente (*Tras salida*), significa que el huésped de la noche anterior que ocupa esa misma habitación todavía figura **En casa** con salida programada para hoy. Primero completa el **Check-out** de la reserva saliente (cobrando cualquier saldo pendiente) y enseguida se habilitará el **Check-in** para la llegada.

### ¿Qué pasa cuando desactivo un huésped, habitación, servicio o tarifa?

Posada realiza un **borrado lógico**: los registros desactivados dejan de aparecer en los listados y selectores activos para nuevas operaciones, pero todas las reservas, consumos y pagos históricos que los referencian se conservan intactos para consulta y auditoría. En el caso de desactivar una **tarifa**, esa combinación de temporada y tipo pasa a calcularse automáticamente con el precio base por el multiplicador de la temporada.
