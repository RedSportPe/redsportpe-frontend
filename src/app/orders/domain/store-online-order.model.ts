import { DeliveryMethod, ShippingDetails } from './order.model';

/**
 * Pedido web pagado visto desde la caja de una tienda. Los que nadie tomó
 * llegan a todas las tiendas; la primera que lo toma se lo queda y lo prepara.
 * missing dice qué prendas no tiene esta tienda (sin ellas no puede tomarlo).
 */
/** dispatch = lo despacha mi tienda · helper = lo despacha otra, pero lleva prendas mías ·
 *  take = nadie quedó a cargo (no se pudo asignar solo): la primera que lo toma. */
export type StoreOrderRole = 'dispatch' | 'helper' | 'take';

export interface StoreOnlineOrder {
  id: string;
  role: StoreOrderRole;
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
  dispatchedAt: string | null;
  dispatchedBy: string | null;
  /** Mi tienda lo despacha y aún no lo marcó despachado */
  canDispatch: boolean;
  canTake: boolean;
  missing: { sku: string; productName: string; quantity: number }[];
  items: { sku: string; productName: string; imageUrl: string; quantity: number; unitPrice: number; store: string | null }[];
}

/**
 * Pendientes de despachar (mi tienda, aún en la tienda), despachados (ya
 * salieron, la administradora sigue el reparto), prendas para otra tienda y
 * por tomar (pedidos que no se pudieron asignar solos).
 */
export function splitStoreOrders(orders: StoreOnlineOrder[]): {
  toDispatch: StoreOnlineOrder[];
  dispatched: StoreOnlineOrder[];
  helping: StoreOnlineOrder[];
  toTake: StoreOnlineOrder[];
  mine: StoreOnlineOrder[];
} {
  const mine = orders.filter(o => o.role === 'dispatch' || (!o.role && o.takenByMyStore));
  return {
    toDispatch: mine.filter(o => !o.dispatchedAt && o.trackingStep === 0),
    dispatched: mine.filter(o => !!o.dispatchedAt || o.trackingStep > 0),
    helping: orders.filter(o => o.role === 'helper'),
    toTake: orders.filter(o => !o.dispatchStore),
    mine,
  };
}

/** Por qué no se puede tomar: las prendas que faltan en esta tienda. */
export function cannotTakeReason(order: StoreOnlineOrder): string | null {
  if (order.canTake || order.missing.length === 0) return null;
  return `Tu tienda no tiene: ${order.missing
    .map(m => `${m.quantity} × ${m.productName}`)
    .join(', ')}`;
}
