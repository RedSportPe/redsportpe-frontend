import { DeliveryMethod, ShippingDetails } from './order.model';

/**
 * Pedido web pagado visto desde la caja de una tienda. Los que nadie tomó
 * llegan a todas las tiendas; la primera que lo toma se lo queda y lo prepara.
 * missing dice qué prendas no tiene esta tienda (sin ellas no puede tomarlo).
 */
export interface StoreOnlineOrder {
  id: string;
  code: string;
  method: DeliveryMethod;
  paidAt: string;
  deliveryDate: string | null;
  trackingStep: number;
  shipping: ShippingDetails;
  total: number;
  takenByMyStore: boolean;
  dispatchStore: string | null;
  dispatchTakenAt: string | null;
  dispatchTakenBy: string | null;
  canTake: boolean;
  missing: { sku: string; productName: string; quantity: number }[];
  items: { sku: string; productName: string; imageUrl: string; quantity: number; unitPrice: number }[];
}

/** Por tomar (llegan a todas) y tomados por mi tienda (los que preparo). */
export function splitStoreOrders(orders: StoreOnlineOrder[]): {
  toTake: StoreOnlineOrder[];
  mine: StoreOnlineOrder[];
} {
  return {
    toTake: orders.filter(o => !o.dispatchStore),
    mine: orders.filter(o => o.takenByMyStore),
  };
}

/** Por qué no se puede tomar: las prendas que faltan en esta tienda. */
export function cannotTakeReason(order: StoreOnlineOrder): string | null {
  if (order.canTake || order.missing.length === 0) return null;
  return `Tu tienda no tiene: ${order.missing
    .map(m => `${m.quantity} × ${m.productName}`)
    .join(', ')}`;
}
