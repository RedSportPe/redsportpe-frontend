/** Texts the admin confirms before a delete. Kept here so they can be tested
 *  and stay the same wording on every page. */

export function confirmDeleteStore(name: string, code: string): string {
  return (
    `¿Eliminar ${name} (${code})?\n` +
    'Su caja deja de vender y sus tallas dejan de mostrarse en la web. Las ventas y boletas que ya hizo se conservan.'
  );
}

export function confirmDeletePromotion(productName: string): string {
  return `¿Eliminar la promoción de "${productName}"?\nEl producto vuelve a su precio normal en la tienda y en la caja.`;
}

export function confirmResetTwoFactor(name: string): string {
  return (
    `¿Reiniciar la verificación en dos pasos de ${name}?\n` +
    'Úsalo solo si perdió su celular y sus códigos de respaldo. La próxima vez que entre escaneará un QR nuevo con Google Authenticator.'
  );
}
