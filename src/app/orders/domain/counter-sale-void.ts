import { Order } from './order.model';
import { localDay } from './order-filter';

/** A counter sale that was voided: it stays listed but no longer counts */
export function isVoided(sale: Order): boolean {
  return !!sale.voidedAt || sale.status === 'CANCELLED';
}

/** Only today's paid counter sales can be voided (the API enforces the same rule) */
export function canVoid(sale: Order, now: Date = new Date()): boolean {
  return (
    sale.method === 'tienda' &&
    !!sale.paidAt &&
    !isVoided(sale) &&
    localDay(sale.paidAt) === localDay(now.toISOString())
  );
}
