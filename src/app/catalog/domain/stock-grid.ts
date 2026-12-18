import { Variant } from './product.model';
import { ADULT_SIZES, KID_SIZES, buildSku, isValidSku, sizesForGender } from './sku.value-object';

/** Admin product form: stock is typed in a table of sizes (rows) × colors
 *  (columns). The colors come from the photos, so the admin never picks a
 *  color per variant; every cell becomes one variant (one SKU). */

export type Gender = Variant['gender'];

export const GENDER_OPTIONS: [Gender, string][] = [
  ['H', 'Hombre'],
  ['M', 'Mujer'],
  ['U', 'Unisex'],
  ['NO', 'Niño'],
  ['NA', 'Niña'],
];

export interface StockRow {
  gender: Gender;
  size: string;
}

export function genderLabel(gender: Gender): string {
  return GENDER_OPTIONS.find(([code]) => code === gender)?.[1] ?? gender;
}

/** Sizes the admin can tick for the chosen "para quién": letters for adults,
 *  even numbers for kids (both when both kinds are chosen). */
export function sizeChoices(genders: Gender[]): string[] {
  const adults = genders.some(g => !['NO', 'NA'].includes(g));
  const kids = genders.some(g => ['NO', 'NA'].includes(g));
  return [...(adults ? ADULT_SIZES : []), ...(kids ? KID_SIZES : [])];
}

/** One row per gender × size that gender can wear, in the usual order */
export function stockRows(genders: Gender[], sizes: string[]): StockRow[] {
  const rows: StockRow[] = [];
  for (const [gender] of GENDER_OPTIONS) {
    if (!genders.includes(gender)) continue;
    for (const size of sizesForGender(gender)) {
      if (sizes.includes(size)) rows.push({ gender, size });
    }
  }
  return rows;
}

export function cellKey(gender: string, size: string, color: string): string {
  return `${gender}|${size}|${color}`;
}

export interface GridInput {
  brand: string;
  productCode: string;
  storeCode: string;
  rows: StockRow[];
  colors: string[];
  /** Stock typed for NEW cells, by cellKey */
  stock: Record<string, number>;
  /** Variants the product already has: kept as they are (their stock changes
   *  in Inventario), wherever they are in the table or not */
  existing: Variant[];
}

/** Existing variants of the chosen tienda, by cellKey */
export function existingByCell(existing: Variant[], storeCode: string): Map<string, Variant> {
  const map = new Map<string, Variant>();
  for (const v of existing) {
    if (v.sku.split('-')[5] === storeCode) map.set(cellKey(v.gender, v.size, v.color), v);
  }
  return map;
}

/** Every variant the product will have: the existing ones untouched plus one
 *  new variant per empty cell. Throws when a SKU would be invalid. */
export function gridVariants(input: GridInput): Variant[] {
  const existing = existingByCell(input.existing, input.storeCode);
  const variants: Variant[] = [...input.existing];
  for (const row of input.rows) {
    for (const color of input.colors) {
      const key = cellKey(row.gender, row.size, color);
      if (existing.has(key)) continue;
      variants.push({
        sku: buildSku(input.brand, input.productCode, row.gender, row.size, color, input.storeCode),
        gender: row.gender,
        size: row.size,
        color,
        totalStock: Math.max(0, Math.floor(input.stock[key] ?? 0)),
      });
    }
  }
  return variants;
}

/** The table can be saved: at least one cell and every SKU valid and unique */
export function isGridValid(variants: Variant[]): boolean {
  if (variants.length === 0) return false;
  const skus = variants.map(v => v.sku);
  return skus.every(isValidSku) && new Set(skus).size === skus.length;
}

/** Category shown in the store, from the garment type (Polo → Polos,
 *  Pantalón → Pantalones, Short → Shorts) */
export function categoryForGarmentType(label: string): string {
  const name = label.trim();
  if (!name || /s$/i.test(name)) return name;
  if (/[nlrdzj]$/i.test(name)) {
    // the accent of the last syllable goes away in the plural
    return `${name.replace(/[áéíóú](?=[a-z]$)/i, c => 'aeiou'['áéíóú'.indexOf(c.toLowerCase())])}es`;
  }
  return `${name}s`;
}
