import { confirmDeletePromotion, confirmDeleteStore } from './delete-confirmations';

describe('confirmar antes de borrar', () => {
  it('names the tienda and says what happens to its caja', () => {
    const text = confirmDeleteStore('Tienda 2', 'T2');
    expect(text).toContain('Tienda 2 (T2)');
    expect(text).toContain('Su caja deja de vender');
  });

  it('names the product of the promotion', () => {
    expect(confirmDeletePromotion('Casaca Cortavientos')).toContain('"Casaca Cortavientos"');
  });
});
