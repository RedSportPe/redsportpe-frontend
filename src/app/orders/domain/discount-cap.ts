/** The admin's cap on the regateo, per tienda: the most the caja may take off,
 *  as a % of the ticket at its current price (promo already applied).
 *  null = no cap. The API enforces the same rule; this only warns first. */
export function maxDiscountAllowed(base: number, cap: number | null | undefined): number | null {
  if (cap == null) return null;
  return Math.floor(base * cap) / 100;
}

/** True when the discount goes over the cap (compared in céntimos, as the API does) */
export function exceedsDiscountCap(base: number, finalTotal: number, cap: number | null | undefined): boolean {
  if (cap == null) return false;
  const baseCents = Math.round(base * 100);
  const discountCents = baseCents - Math.round(finalTotal * 100);
  return discountCents * 100 > cap * baseCents;
}

/** The admin's form field: '' = no cap, otherwise a whole number 0 to 100 */
export function parseDiscountCap(text: string): number | null | 'invalid' {
  const value = text.trim();
  if (value === '') return null;
  if (!/^\d{1,3}$/.test(value)) return 'invalid';
  const n = Number(value);
  return n <= 100 ? n : 'invalid';
}
