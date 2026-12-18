import { storeCodeOfSku } from '../../catalog/domain/sku.value-object';
import { CartItem } from './cart-item.model';
import { Order } from './order.model';

/** Tiendas that must prepare a web order (from its SKUs), in T1, T2… order. */
export function storesOfOrder(order: Pick<Order, 'items'>): string[] {
  const codes = new Set<string>();
  for (const item of order.items) {
    const code = storeCodeOfSku(item.sku);
    if (code) codes.add(code);
  }
  return [...codes].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

/** The lines of an order that a tienda prepares. */
export function linesOfStore(order: Pick<Order, 'items'>, storeCode: string): CartItem[] {
  return order.items.filter(item => storeCodeOfSku(item.sku) === storeCode);
}

/** What a tienda sold inside an order: sum of ITS lines (unitPrice × qty).
 *  A web order with T1 and T3 garments counts part for T1 and part for T3,
 *  never the whole total for both. */
export function storeShare(order: Pick<Order, 'items'>, storeCode: string): number {
  const cents = linesOfStore(order, storeCode)
    .reduce((sum, item) => sum + Math.round(item.unitPrice * 100) * item.quantity, 0);
  return cents / 100;
}
