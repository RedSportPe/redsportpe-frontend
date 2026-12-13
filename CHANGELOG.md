# Cambios

Este archivo sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones siguen [SemVer](https://semver.org/lang/es/): `MAYOR.MENOR.PARCHE`.
Los mensajes de commit usan [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/) (`feat`, `fix`, `docs`, `chore`…), y de ellos sale cada versión: un `feat` sube la MENOR, un `fix` la PARCHE y un cambio que rompe algo que ya funcionaba sube la MAYOR.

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

[1.0.0]: https://github.com/RedSportPe/redsportpe-frontend/releases/tag/v1.0.0
