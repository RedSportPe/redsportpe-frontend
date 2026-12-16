/** Configuración local (ng serve). Apunta al API en tu computadora. */
export const environment = {
  apiUrl: 'http://localhost:8080/api',
  googleClientId: '',
  /**
   * Compras por la web. false = sin carrito ni pago: la tienda muestra el aviso
   * "Aún en construcción" y el cliente solo crea su cuenta y guarda favoritos.
   * Cámbialo a true cuando el pago con QR esté listo.
   */
  onlineSalesOpen: false,
};
