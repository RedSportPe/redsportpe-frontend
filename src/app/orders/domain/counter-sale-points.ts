import { Order } from './order.model';
import { isVoided } from './counter-sale-void';
import { localDay } from './order-filter';

/** A counter sale that still hasn't given its Puntos RedSport. The cashier can
 *  give them only on the same day; the admin, any day (the API checks the same). */
export function canGivePoints(sale: Order, byAdmin: boolean, now: Date = new Date()): boolean {
  if (sale.method !== 'tienda' || !sale.paidAt || isVoided(sale) || sale.pointsAwarded) return false;
  return byAdmin || localDay(sale.paidAt) === localDay(now.toISOString());
}
