import { Product } from '../../catalog/domain/product.model';
import { searchRegister } from './register-search';

function product(id: string, name: string, category: string, skus: [string, string, string, number][]): Product {
  return {
    id, name, description: 'Tela dry fit', category, price: 89.9, imageUrl: '',
    published: true, featured: false, salesCount: 0, createdAt: '2026-12-01',
    variants: skus.map(([sku, size, color, totalStock]) => ({ sku, gender: 'H', size, color, totalStock })),
  };
}

describe('caja search by name', () => {
  const products = [
    product('nova', 'Conjunto Nova', 'Conjuntos', [
      ['RS-CJNOVA-H-M-ROJ-T1', 'M', 'ROJ', 3],
      ['RS-CJNOVA-H-L-ROJ-T1', 'L', 'ROJ', 0],
      ['RS-CJNOVA-H-M-NEG-T1', 'M', 'NEG', 2],
      ['RS-CJNOVA-H-M-ROJ-T2', 'M', 'ROJ', 5],
    ]),
    product('polo', 'Polo Básico', 'Polos', [
      ['RS-PLBAS-H-S-BLA-T1', 'S', 'BLA', 4],
    ]),
  ];
  const skus = (query: string, store: string | null = 'T1') =>
    searchRegister(products, query, store).map(m => m.variant.sku);

  it('finds every variant of the tienda by the product name, in stock first', () => {
    expect(skus('conjunto nova')).toEqual([
      'RS-CJNOVA-H-M-NEG-T1',
      'RS-CJNOVA-H-M-ROJ-T1',
      'RS-CJNOVA-H-L-ROJ-T1',
    ]);
  });

  it('ignores case, accents and word order', () => {
    expect(skus('NOVA conjunto')).toHaveLength(3);
    expect(skus('polo basico')).toEqual(['RS-PLBAS-H-S-BLA-T1']);
    expect(skus('POLO BÁSICO')).toEqual(['RS-PLBAS-H-S-BLA-T1']);
  });

  it('narrows by color name and by size code', () => {
    expect(skus('nova rojo')).toEqual(['RS-CJNOVA-H-M-ROJ-T1', 'RS-CJNOVA-H-L-ROJ-T1']);
    expect(skus('nova rojo m')).toEqual(['RS-CJNOVA-H-M-ROJ-T1']);
    expect(skus('nova m l')).toEqual([]);
  });

  it('also matches part of the SKU', () => {
    expect(skus('cjnova neg')).toEqual(['RS-CJNOVA-H-M-NEG-T1']);
  });

  it('lists only the tienda’s own SKUs', () => {
    expect(skus('nova rojo m', 'T2')).toEqual(['RS-CJNOVA-H-M-ROJ-T2']);
    expect(skus('nova', null)).toHaveLength(4);
  });

  it('waits for at least 2 letters and finds nothing for unknown words', () => {
    expect(skus('n')).toEqual([]);
    expect(skus('zapatilla')).toEqual([]);
  });
});
