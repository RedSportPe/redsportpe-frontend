# Cambios

Este archivo sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones siguen [SemVer](https://semver.org/lang/es/): `MAYOR.MENOR.PARCHE`.
Los mensajes de commit usan [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/) (`feat`, `fix`, `docs`, `chore`…), y de ellos sale cada versión: un `feat` sube la MENOR, un `fix` la PARCHE y un cambio que rompe algo que ya funcionaba sube la MAYOR.

## [Unreleased]

### Añadido
- Puntos RedSport en la tienda física: en Cobro, la caja busca al cliente por su correo o el celular de sus Datos de entrega, ve su nombre a medias y la venta le da sus puntos (1 sol = 1 punto). Si se olvidó, la caja puede darlos el mismo día desde Ventas y la administradora cualquier día desde Pedidos. Si se anula la venta, los puntos se quitan. Mi cuenta muestra de dónde salió cada punto. Necesita el API con `db/010_puntos_redsport.sql`.
- Al iniciar sesión, la administradora entra directo a su panel y la caja de cada tienda directo a su caja.
- Pantalla Equipo en el panel (/admin/equipo): lista de administradoras y alta de otra cuenta de administradora, por ejemplo con un correo @redsportperu.store.
- En Mi cuenta se puede cambiar el nombre (clientes y administradoras) y la contraseña (cuentas con correo).
- Los paneles de administradora y de caja tienen Mi cuenta y contraseña y Cerrar sesión al pie.
- Agentes Comerciales muestra el correo de acceso de cada caja.
- Mi cuenta tiene un botón "Otros" debajo de Cerrar sesión, con la opción "Borrar cuenta" (solo clientes). Antes de borrar, un aviso explica en palabras simples qué se pierde y pide la contraseña (o escribir BORRAR en cuentas de Google) y el código de dos pasos si está activo.

### Cambiado
- El botón Cerrar sesión de Mi cuenta ahora es rojo.
- Para la administradora y la caja, Mi cuenta ya no muestra puntos, datos de entrega, favoritos ni historial de compras; muestra el acceso a su panel.
- Al editar una tienda en Agentes Comerciales se guardan también el nombre, la dirección, el teléfono y el ubigeo; el correo y la contraseña de la caja solo se tocan si cambian.
- El ejemplo de correo de la caja es tienda1@redsportperu.store.

### Corregido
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

[1.1.2]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.1.2
[1.1.1]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.1.1
[1.1.0]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.1.0
[1.0.0]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.0.0
