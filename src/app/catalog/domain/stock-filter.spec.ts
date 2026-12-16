import { filterProducts, isLowStock, matchesStockFilter } from './stock-filter';
import { Product } from './product.model';

function product(id: string, name: string, stocks: number[], category = 'Casacas'): Product {
  return {
    id,
    name,
    description: '',
    category,
    price: 89.9,
    imageUrl: '',
    published: true,
    featured: false,
    salesCount: 0,
    createdAt: '2026-12-01',
    variants: stocks.map((totalStock, i) => ({
      sku: `RS-${id}-H-M-NEG-T${i + 1}`,
      gender: 'H',
      size: 'M',
      color: 'NEG',
      totalStock,
    })),
  };
}

describe('stock bajo', () => {
  it('counts 1 to 5 units as low, 0 as sold out', () => {
    expect(isLowStock(5)).toBe(true);
    expect(isLowStock(6)).toBe(false);
    expect(isLowStock(0)).toBe(false);
    expect(matchesStockFilter(0, 'agotado')).toBe(true);
    expect(matchesStockFilter(3, 'agotado')).toBe(false);
    expect(matchesStockFilter(40, 'todos')).toBe(true);
  });
});

describe('búsqueda en Productos', () => {
  const list = [
    product('CJCN', 'Casaca Cortavientos', [2, 1]),
    product('PLRB', 'Polo Básico', [20], 'Polos'),
    product('SHRT', 'Short Running', [0], 'Shorts'),
  ];

  it('finds by name, category or SKU, without caring about case', () => {
    expect(filterProducts(list, 'casaca', 'todos').map(p => p.id)).toEqual(['CJCN']);
    expect(filterProducts(list, 'POLOS', 'todos').map(p => p.id)).toEqual(['PLRB']);
    expect(filterProducts(list, 'rs-shrt', 'todos').map(p => p.id)).toEqual(['SHRT']);
  });

  it('filters by the product total stock across tiendas', () => {
    expect(filterProducts(list, '', 'bajo').map(p => p.id)).toEqual(['CJCN']);
    expect(filterProducts(list, '', 'agotado').map(p => p.id)).toEqual(['SHRT']);
    expect(filterProducts(list, '', 'todos').length).toBe(3);
  });
});
