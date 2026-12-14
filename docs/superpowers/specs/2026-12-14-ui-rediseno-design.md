# Rediseño visual de la tienda (v1.1) — diseño corto

**Por qué:** la web publicada se veía simple. Parte es diseño y parte es que aún no hay productos publicados (la portada escondía Tendencias y Novedades y quedaba casi vacía).

**Aprobado por Programador (2026-12-14):** la línea propuesta (portada con bloque grande arriba, barra de envíos, accesos por categoría, tarjetas más grandes con precio de promo tachado, íconos y menú para celular, pie completo, aviso "muy pronto" sin productos). Paleta rojo, negro, gris y blanco. Sin fotos de ejemplo: bloques neutros hasta tener fotos propias. Botón de apariencia clara/oscura donde el nuevo color crece como un círculo desde el botón.

**Enfoques considerados:**
1. Retocar solo colores y tamaños → no resuelve la portada vacía.
2. Rediseñar la parte de clientes sobre los tokens existentes y agregar tokens de tema (elegido): cambia el aspecto sin tocar reglas ni el API.
3. Adoptar una librería de UI → reescritura grande y otro estilo; no hace falta.

**Decisiones:**
- El tema claro solo aplica a la tienda (`.rs-store`); administración y caja siguen oscuras.
- La elección se guarda en el navegador (`redsport_theme`).
- Logo en texto hasta recibir el archivo oficial.
- El botón del Club de WhatsApp muestra "Muy pronto" mientras no haya enlace real.
- `.htaccess` para que recargar una página no dé el 404 de Hostinger.

**No incluye:** cambios en el API, páginas de administración o caja, Libro de Reclamaciones (queda en deuda técnica).
