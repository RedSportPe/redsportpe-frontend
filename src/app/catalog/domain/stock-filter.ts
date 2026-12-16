import { Product } from './product.model';
import { totalStock } from './product-badges';

/** At or under this many units a SKU (or a product) counts as low stock */
export const LOW_STOCK_LIMIT = 5;

export type StockFilter = 'todos' | 'bajo' | 'agotado';

export const STOCK_FILTER_LABELS: Record<StockFilter, string> = {
  todos: 'Todos',
  bajo: 'Stock bajo',
  agotado: 'Agotados',
};

export function isLowStock(units: number): boolean {
  return units > 0 && units <= LOW_STOCK_LIMIT;
}

export function matchesStockFilter(units: number, filter: StockFilter): boolean {
  switch (filter) {
    case 'bajo': return isLowStock(units);
    case 'agotado': return units === 0;
    default: return true;
  }
}

/** Admin Productos search: name, category or any of its SKUs */
export function matchesProductQuery(product: Product, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    product.name.toLowerCase().includes(q) ||
    product.category.toLowerCase().includes(q) ||
    product.variants.some(v => v.sku.toLowerCase().includes(q))
  );
}

/** Admin Productos list: search, then stock filter on the product's total stock */
export function filterProducts(products: Product[], query: string, filter: StockFilter): Product[] {
  return products.filter(p => matchesProductQuery(p, query) && matchesStockFilter(totalStock(p), filter));
}
