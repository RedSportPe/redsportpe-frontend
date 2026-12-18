import {
  confirmDeletePromotion,
  confirmDeleteStore,
  confirmResetTwoFactor,
} from './delete-confirmations';

describe('confirmar antes de borrar', () => {
  it('names the tienda and says what happens to its caja', () => {
    const text = confirmDeleteStore('Tienda 2', 'T2');
    expect(text).toContain('Tienda 2 (T2)');
    expect(text).toContain('Su caja deja de vender');
  });

  it('names the product of the promotion', () => {
    expect(confirmDeletePromotion('Casaca Cortavientos')).toContain('"Casaca Cortavientos"');
  });

  it('names the admin whose two-step verification is reset', () => {
    const text = confirmResetTwoFactor('Rosa');
    expect(text).toContain('de Rosa?');
    expect(text).toContain('QR nuevo');
  });
});
