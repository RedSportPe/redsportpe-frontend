# Cambios

Este archivo sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones siguen [SemVer](https://semver.org/lang/es/): `MAYOR.MENOR.PARCHE`.
Los mensajes de commit usan [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/) (`feat`, `fix`, `docs`, `chore`…), y de ellos sale cada versión: un `feat` sube la MENOR, un `fix` la PARCHE y un cambio que rompe algo que ya funcionaba sube la MAYOR.

## [Unreleased]

## [1.8.0] - 2026-12-23

Buscar por nombre en la caja, switches de visibilidad del producto, caja que vende ocultos y renovar pedidos vencidos. Necesita el API 1.6.0 (sin migraciones).

### Agregado
- **Buscar por nombre en la caja y en Consultar precio:** además de escanear el SKU, se puede escribir el nombre, el color o la talla ("conjunto nova", "nova rojo m") y elegir la prenda de una lista con foto, precio y stock de la tienda (clic, o ↑ ↓ y Enter). No distingue mayúsculas ni tildes y acepta las palabras en cualquier orden. La pistola sigue igual: el SKU completo se agrega solo, sin abrir la lista. Busca en los mismos productos que vende la caja (también los ocultos del catálogo).

### Cambiado
- **Formulario de producto, Visibilidad:** dos switches a la derecha de su nombre, "Publicar en catálogo" y "Colocar en tendencias". Al crear un producto los dos vienen apagados, así se puede guardar con su stock y publicarlo cuando tenga sus fotos; al editarlo se encienden o apagan. Cada switch dice qué pasa con el producto (oculto, se ve en la tienda, sale en Tendencias o saldrá cuando lo publiques).
- **La caja vende productos ocultos del catálogo:** Caja y Consultar precio leen `GET /api/operator/products` (publicados y ocultos, no los borrados). Un producto guardado con stock mientras llegan sus fotos ya se puede vender en tienda; en la web sigue oculto. Necesita el API con ese endpoint.
- **Renovar pedido vencido:** el botón "Renovar pedido" (antes "Generar nuevo QR") revisa el stock de cada prenda y vuelve a pedir las que haya, con los precios de hoy y 8 horas más; el QR de Yape es el mismo. Una ventana muestra "X de N prendas renovadas", las tarjetas de las renovadas y, solo si faltó alguna, las que no se pudieron renovar ("Sin stock" o "No disponible" si se ocultó o borró). "Aceptar y continuar" lleva al pago; si ninguna se pudo, ofrece ir al catálogo.
- **"Guardar cambios" vibra** al presionarlo en el celular (formulario de producto, Inventario y Agentes comerciales). Funciona en Android; el iPhone no deja vibrar desde la web.

## [1.7.0] - 2026-12-23

Pago web con Yape con código de seguridad, estados del pedido, despacho por tienda y reportes de incidentes. Necesita el API 1.5.0 (`db/012` y `db/013`). El pago web sigue oculto en producción (`onlineSalesOpen: false`).

### Agregado
- **Pago con Yape con código de seguridad:** el cliente escanea el QR real de la tienda (`public/pagos/qr-yape.png`, solo el cuadro del QR) y, para continuar, escribe los 3 dígitos del código de seguridad de su constancia; el número de operación es opcional. El pedido queda "Pendiente de confirmar" y se puede corregir el código mientras está en revisión.
- **Estados del pedido web:** Por pagar → Pendiente de confirmar → Pendiente de despachar → Despachado → Entregado, en Mis pedidos, en la pantalla de pago y en /admin/pedidos (con un filtro por cada estado).
- **La administradora confirma escribiendo el código** que ve en su Yape y el monto que le llegó; nada viene prellenado.
- **Pedidos Online de la caja:** "Pendientes de despachar" con el botón "Marcar despachado", "Prendas para otra tienda", "Por tomar" y "Despachados".
- **Reportar incidente:** botón en cada pedido web de Mis pedidos y página /admin/incidentes para marcarlos "Faltan datos" (el cliente responde) o "Resuelto".

### Corregido
- Tras "Generar QR de pago" el cliente ya no cae en "Tu carrito está vacío": va directo a la pantalla del QR.
- Un pedido con el pago en revisión se muestra como tal en el pago y en el carrito, y no como vencido.
- El formulario de producto pasa a una tienda activa si la tienda de sus tallas fue eliminada.
- El QR de pago queda centrado y más grande en el celular, y el botón "Copiar" del número Yape ya se lee sobre el cuadro blanco.

## [1.6.1] - 2026-12-19

Arreglos del formulario de producto. Sin cambios en el API.

### Corregido
- Formulario de producto: la lista de tiendas salía vacía si se entraba directo a "Nuevo producto"; ahora el formulario pide las tiendas al API y, si no hay ninguna, avisa que se registra en Agentes comerciales.
- Los colores detectados en las fotos (Vino, Azul marino…) salían sin nombre en el formulario; ahora el formulario carga la lista de colores del API.
- En el detalle del producto las tallas salen en orden (S, M, L…), no en el orden en que se crearon.
- Las fotos subidas a la vez quedan en el orden en que se eligieron (la primera elegida es la portada).

## [1.6.0] - 2026-12-19

Formulario de producto ordenado y bolitas de color en el catálogo. Necesita el API 1.4.0 (`db/011_colores_de_fotos.sql`).

### Cambiado
- Formulario de producto del panel ordenado en 5 secciones (Datos, Fotos y colores, Tallas y stock, Código, Visibilidad) con una barra de guardar siempre visible que dice qué falta. Las listas desplegables son propias (sin el select gris de antes) y la categoría se llena sola con el tipo de prenda.
- Ya no se agrega variante por variante eligiendo el color: el stock se escribe en una tabla de tallas × colores, y los colores salen de las fotos. Los SKU que ya existen no cambian.

### Añadido
- Fotos de producto: se suben varias a la vez o arrastrando, el API detecta el color de cada una y se puede corregir (con segundo color para prendas de dos colores).
- Bolitas de color en las tarjetas del catálogo y en el detalle del producto: al tocar una se ve la foto de ese color.

## [1.5.0] - 2026-12-18

Checkout por pasos (sigue oculto en producción con "En construcción" mientras `onlineSalesOpen` sea `false`). Necesita el API 1.3.0.

### Cambiado
- Checkout por pasos en su propia dirección, /checkout: Tus datos (quién recibe, celular y DNI) → Dirección (departamento, provincia, distrito, dirección y referencia) → Envío (motorizado o agencia Shalom en el mapa) → Pago (Yape o Plin con QR). Cada paso tiene su dirección, así Atrás vuelve al paso anterior, y lo llenado se recuerda si recargas la página. La dirección vieja /carrito/checkout lleva a /checkout. Necesita el API con `delivery` en POST /orders.
- Ya no hace falta llenar Datos de entrega en Mi cuenta antes de comprar: lo que el cliente escribe en el checkout se guarda ahí solo. Si ya tenía datos completos, el checkout pregunta "¿Usamos tus datos guardados?" (Sí llena el formulario, No lo deja vacío) y solo los reemplaza si marca "Guardar estos datos en Mi cuenta". El nombre de quien recibe es solo para el pedido; el nombre de la cuenta no cambia.

## [1.4.0] - 2026-12-18

Landing de RedSport dentro de la tienda.

### Añadido
- Landing en redsportperu.store/lp (para el enlace de TikTok, Facebook y WhatsApp): logo, botones a Ver catálogo, Hombre, Mujer, Niño, Niña y Promos, enlaces a WhatsApp, TikTok y Facebook, y el stand de Fronteras Unidas de Grau con su mapa, horario y botón Cómo llegar. Va a pantalla completa, sin la barra de la tienda. La dirección redsportperu.store/landing-page lleva a /lp.

## [1.3.1] - 2026-12-18

### Corregido
- Panel de administradora en celular: la barra de arriba con el botón ☰ ya no ocupa un tercio de la pantalla; queda fija en 60 px.

## [1.3.0] - 2026-12-18

Panel de administradora cómodo en celular.

### Cambiado
- Panel de administradora en celular: el menú (Productos, Inventario, Pedidos, Descuentos, Agentes Comerciales, Equipo y la cuenta) se esconde a la izquierda y se abre con el botón ☰ de la barra de arriba. Se cierra al elegir una opción, al tocar fuera o con Escape. En PC sigue la barra lateral fija.

## [1.2.0] - 2026-12-18

Cuentas más seguras (verificación en dos pasos, recuperar contraseña, borrar cuenta), cuentas del personal, QR de cada tienda en la caja, Puntos RedSport en la tienda física y más control en los paneles de administradora y caja. Necesita el API 1.2.0.

### Añadido
- Puntos RedSport en la tienda física: en Cobro, la caja busca al cliente por su correo o el celular de sus Datos de entrega, ve su nombre a medias y la venta le da sus puntos (1 sol = 1 punto). Si se olvidó, la caja puede darlos el mismo día desde Ventas y la administradora cualquier día desde Pedidos. Si se anula la venta, los puntos se quitan. Mi cuenta muestra de dónde salió cada punto. Necesita el API con `db/010_puntos_redsport.sql`.
- Verificación en dos pasos con Google Authenticator: el login pide el código de 6 números (o uno de respaldo) cuando la cuenta la tiene. La administradora que aún no la activó escanea su QR al entrar y ve sus códigos de respaldo una sola vez. En Mi cuenta se activa, se crean códigos nuevos y se apaga (salvo administradoras).
- "¿Olvidaste tu contraseña?" en el login manda un enlace por correo, y la página /restablecer-contrasena crea la nueva contraseña. El enlace vence en 30 minutos y sirve una sola vez.
- Al iniciar sesión, la administradora entra directo a su panel y la caja de cada tienda directo a su caja.
- Pantalla Equipo en el panel (/admin/equipo): lista de administradoras, quién activó la verificación en dos pasos, alta de otra cuenta de administradora (por ejemplo con un correo @redsportperu.store) y reinicio de su verificación.
- En Mi cuenta se puede cambiar el nombre (clientes y administradoras) y la contraseña (cuentas con correo).
- Los paneles de administradora y de caja tienen Mi cuenta y contraseña y Cerrar sesión al pie.
- Agentes Comerciales muestra el correo de acceso de cada caja.
- Mi cuenta tiene un botón "Otros" debajo de Cerrar sesión, con la opción "Borrar cuenta" (solo clientes). Antes de borrar, un aviso explica en palabras simples qué se pierde y pide la contraseña (o escribir BORRAR en cuentas de Google) y el código de dos pasos si está activo.
- Pedidos Online en la caja: cada tienda ve los pedidos web pagados con prendas suyas (solo sus líneas y su parte del monto), y Pedidos de la administradora muestra qué tienda prepara cada pedido.
- Filtros en Pedidos de la administradora: estado, canal, rango de fechas y búsqueda por código, boleta, cliente, celular o SKU.
- Anular una venta de caja del mismo día con motivo obligatorio: queda tachada con su motivo, no suma en los totales y la administradora la ve como Anulada en caja.
- Cierre de caja en Ventas: efectivo en caja, QR Yape/Plin, total y anuladas del filtro (el mixto suma cada parte donde va), con un botón Hoy.
- Confirmación antes de eliminar una tienda o una promoción.
- Inventario y Productos tienen chips Todos / Stock bajo / Agotados, Productos tiene búsqueda por nombre, categoría o SKU, y el stock bajo o agotado se marca en rojo.
- QR de Yape de cada tienda en la caja: en Agentes Comerciales se sube la foto del QR y el titular de cada tienda, y la caja lo muestra con el monto al cobrar con QR o mixto (con botón para verlo en grande). La cajera revisa el pago, confirma y se imprime como siempre. Necesita `db/009_qr_pago_tienda.sql` en el API.
- Datos de entrega en Mi cuenta: motorizado o agencia Shalom, celular, DNI, departamento, provincia y distrito, dirección, referencia y agencia en el mapa.
- La caja puede tomar un pedido web pagado desde Pedidos Online (la primera tienda que lo toma se lo queda).
- Base del pago web con Yape (QR, "Ya pagué" o "Pagar después") y costo de envío en el pedido. Sigue oculto en la tienda con `onlineSalesOpen: false` hasta abrir las ventas web.

### Cambiado
- El botón Cerrar sesión de Mi cuenta ahora es rojo.
- Para la administradora y la caja, Mi cuenta ya no muestra puntos, datos de entrega, favoritos ni historial de compras; muestra el acceso a su panel.
- Al editar una tienda en Agentes Comerciales se guardan también el nombre, la dirección, el teléfono y el ubigeo; el correo y la contraseña de la caja solo se tocan si cambian.
- El ejemplo de correo de la caja es tienda1@redsportperu.store.

### Corregido
- El panel de cada tienda suma solo los pedidos web con prendas de esa tienda y solo el monto de sus líneas (antes sumaba todos los pedidos web).
- La boleta dice "consulta en tienda o en redsportperu.store" en vez de redsport.pe/cambios, una página que no existe. Para la boleta impresa, la PC de caja debe usar el print-bridge/serve_escpos.js nuevo.
- Cambiar el nombre y la contraseña en Mi cuenta ya no muestra campos y botones sueltos: cada uno abre un formulario ordenado, con el mismo estilo de Datos de entrega. La contraseña muestra en vivo si cumple las reglas (8 a 72 caracteres, distinta de la actual, las dos coinciden), tiene "Mostrar contraseñas" y Guardar solo se activa cuando todo está bien. Enter guarda y Escape cancela.
- Los errores al crear o editar una tienda muestran el mensaje real del API.

## [1.1.3] - 2026-12-18

### Cambiado
- La pestaña del navegador muestra el logo de RedSport dentro de un círculo blanco en vez del ícono de Angular. También se agregan los íconos para celular (pantalla de inicio en iPhone y Android).

## [1.1.2] - 2026-12-16

### Corregido
- El encabezado ya no obliga a deslizar la página de lado en celular en horizontal ni en tablet: desde 1024 px de ancho usa el menú de hamburguesa y el ícono de cuenta, y en celulares de 320 px los íconos son un poco más chicos.

## [1.1.1] - 2026-12-16

La tienda deja de vender por la web hasta que el pago con QR esté listo.

### Cambiado
- Sin botón de carrito ni panel lateral. "Agregar al carrito" y cualquier dirección de /carrito (checkout y pago incluidos) muestran la tarjeta "En proceso · Aún en construcción". Crear cuenta, favoritos y Mi cuenta siguen igual. Se vuelve a abrir con `onlineSalesOpen: true` en `src/environments`.

## [1.1.0] - 2026-12-15

Nuevo diseño de la tienda, más deportivo, con los colores de la marca y botón de apariencia clara u oscura.

### Añadido
- Rediseño de la tienda: barra de envíos, encabezado con íconos y menú para celular, portada con bloque principal, accesos por categoría, beneficios y pie completo con razón social y RUC.
- Botón de apariencia clara u oscura; el nuevo color crece como un círculo desde el botón y la elección se recuerda.
- Las tarjetas de producto muestran el precio de promoción con el precio normal tachado.
- La portada muestra bloques "Muy pronto" mientras no hay productos publicados.
- Las secciones de la portada aparecen con una animación suave al bajar, y el encabezado toma sombra al hacer scroll.

### Cambiado
- El botón de apariencia va al final del encabezado, a la derecha de Iniciar sesión y Registrarse: muestra una luna en modo oscuro y un sol en modo claro.
- Colores de la marca: rojo #FF0000, negro #000000, blanco #FFFFFF y gris #999999. En modo claro, el texto rojo y el gris usan un tono más oscuro para leerse bien.
- Estilo más deportivo en la tienda: títulos grandes en letra Anton inclinada, portada con franja roja diagonal y líneas de velocidad, banda roja con frases que se mueve, botones y etiquetas cortados en diagonal, categorías con barrido rojo al pasar el mouse y tarjetas de producto con barra roja.

### Corregido
- Recargar una página como /catalogo ya no muestra el error 404 de Hostinger.

## [1.0.0] - 2026-12-13

Primera versión de la web de RedSport conectada al API (Node.js + MySQL). Todo lo que antes vivía en archivos de prueba o en el navegador ahora se guarda en el API.

### Añadido

- **Tienda:** catálogo con filtros, búsqueda, orden y detalle con galería; promociones con su página; favoritos guardados en la cuenta.
- **Cuenta:** registro, inicio de sesión, Google (cuando se configure su ID), Mi cuenta con puntos RedSport y datos de entrega.
- **Compra:** carrito guardado en la cuenta, pedido por motorizado o Shalom, pago con el QR de Yape/Plin de la tienda e informe del número de operación, pedidos sin pagar (renovar o eliminar) y Mis pedidos con seguimiento.
- **Administradora:** productos con variantes y fotos, inventario por SKU, colores y tipos de prenda, descuentos, tiendas con su cuenta de caja, panel de ventas por tienda y pedidos (confirmar o rechazar pagos, avanzar el despacho, cancelar).
- **Caja de tienda:** venta con lector de código de barras, efectivo, QR o mixto, regateo con motivo, boleta con número real de la tienda e impresión por el puente local, Ventas, Consultar precio e impresión de stickers.

### Quitado

- Los datos de prueba en `public/data/*.json`: todo viene del API.

### Pendiente conocido

- Los pedidos web todavía no se asignan a una tienda; las páginas "Pedidos Online" y "Mis Pedidos" de la caja lo explican y la administradora los maneja desde Pedidos.

[1.4.0]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.4.0
[1.3.1]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.3.1
[1.3.0]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.3.0
[1.2.0]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.2.0
[1.1.3]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.1.3
[1.1.2]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.1.2
[1.1.1]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.1.1
[1.1.0]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.1.0
[1.0.0]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.0.0
