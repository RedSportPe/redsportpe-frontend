/** Configuración de producción (ng build). Ningún secreto va aquí: el navegador lo ve todo. */
export const environment = {
  /** API de RedSport publicada en Hostinger */
  apiUrl: 'https://api.redsportperu.store/api',
  /** ID de cliente web de Google (público). Vacío = el botón de Google no se muestra. */
  googleClientId: '',
  /**
   * Compras por la web. false = sin carrito ni pago: la tienda muestra el aviso
   * "Aún en construcción" y el cliente solo crea su cuenta y guarda favoritos.
   * Cámbialo a true cuando el pago con QR esté listo.
   */
  onlineSalesOpen: false,
};
