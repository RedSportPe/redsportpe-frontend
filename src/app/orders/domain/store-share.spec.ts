import { CartItem } from './cart-item.model';
import { linesOfStore, storeShare, storesOfOrder } from './store-share';
import { storeCodeOfSku } from '../../catalog/domain/sku.value-object';

function line(sku: string, unitPrice: number, quantity: number): CartItem {
  return {
    sku, productId: 'p', name: 'Prenda', imageUrl: '', size: 'M', color: 'NEG',
    catalogPrice: unitPrice, unitPrice, quantity, maxStock: 10,
  };
}

describe('store share of a web order', () => {
  const order = {
    items: [
      line('RS-CJCN-H-L-ROJ-T1', 49.9, 2),
      line('RS-CJCN-H-M-ROJ-T3', 59.9, 1),
      line('RS-PDRF-M-S-NEG-T1', 0.1, 3),
    ],
  };

  it('reads the tienda from the SKU suffix', () => {
    expect(storeCodeOfSku('RS-CJCN-H-L-ROJ-T12')).toBe('T12');
    expect(storeCodeOfSku('RS-CJCN-H-L-ROJ')).toBeNull();
  });

  it('lists the tiendas that prepare the order, in order', () => {
    expect(storesOfOrder(order)).toEqual(['T1', 'T3']);
  });

  it('counts only each tienda’s own lines, in exact cents', () => {
    expect(storeShare(order, 'T1')).toBe(100.1);
    expect(storeShare(order, 'T3')).toBe(59.9);
    expect(storeShare(order, 'T2')).toBe(0);
    expect(linesOfStore(order, 'T3').length).toBe(1);
  });
});
