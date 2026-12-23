import { Product, Variant } from '../../catalog/domain/product.model';
import { colorLabel, SIZE_ORDER } from '../../catalog/domain/product-filtering';
import { matchesQuery } from '../../catalog/domain/product-search';
import { storeCodeOfSku } from '../../catalog/domain/sku.value-object';

/** One row of the caja's drop-down: a single variant (talla + color) */
export interface RegisterMatch {
  product: Product;
  variant: Variant;
}

/** Fewer letters than this is still "typing", not a search */
export const REGISTER_SEARCH_MIN_CHARS = 2;
/** Rows shown at once; the cashier types more words to narrow it down */
export const REGISTER_SEARCH_LIMIT = 12;

/** Business rule (caja + Consultar precio): besides the SKU, the cashier can
 *  type words like "conjunto nova" or "nova rojo m" and pick the garment from
 *  a list. Every word must match (any order, no case, no accents):
 *  - a word that IS a size code (s, m, l, xl, xxl, 4…16) must be the
 *    variant's size — otherwise "m" would match every name with an m;
 *  - any other word must match the product's name, category, the color
 *    name or the SKU.
 *  Only the tienda's own SKUs are listed (…-T2 at T2), because each caja
 *  sells only its own stock. In stock first, then by name and size order. */
export function searchRegister(
  products: Product[],
  query: string,
  storeCode: string | null | undefined,
): RegisterMatch[] {
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (query.trim().length < REGISTER_SEARCH_MIN_CHARS) return [];

  const sizeWords = words.map(w => w.toUpperCase()).filter(w => SIZE_ORDER.includes(w));
  const textQuery = words.filter(w => !SIZE_ORDER.includes(w.toUpperCase())).join(' ');
  // Two sizes at once ("m l") can never be one variant
  if (new Set(sizeWords).size > 1) return [];

  const matches: RegisterMatch[] = [];
  for (const product of products) {
    for (const variant of product.variants) {
      if (storeCode && storeCodeOfSku(variant.sku) !== storeCode) continue;
      if (sizeWords.length && variant.size !== sizeWords[0]) continue;
      const text = `${product.name} ${product.category} ${colorLabel(variant.color)} ${variant.sku}`;
      if (!matchesQuery(text, textQuery)) continue;
      matches.push({ product, variant });
    }
  }

  return matches.sort((a, b) =>
    Number(b.variant.totalStock > 0) - Number(a.variant.totalStock > 0)
    || a.product.name.localeCompare(b.product.name, 'es')
    || colorLabel(a.variant.color).localeCompare(colorLabel(b.variant.color), 'es')
    || SIZE_ORDER.indexOf(a.variant.size) - SIZE_ORDER.indexOf(b.variant.size)
  );
}

