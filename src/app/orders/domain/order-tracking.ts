import { DeliveryMethod, Order } from './order.model';

/** The 4-dot timeline each method walks, left to right.
 *  In-store sales are born at the last step: the customer walks out with the bag. */
export const TRACKING_STEPS: Record<DeliveryMethod, string[]> = {
  motorizado: ['Preparando', 'Despachado', 'En camino', 'Entregado'],
  shalom: ['Almacén', 'En agencia', 'En tránsito', 'En destino'],
  tienda: ['Registrado', 'Pagado', 'Empacado', 'Entregado'],
};

export const FINAL_TRACKING_STEP = 3;

export function trackingLabel(order: Order): string {
  return TRACKING_STEPS[order.method][order.trackingStep];
}

export function isDelivered(order: Order): boolean {
  return order.trackingStep >= FINAL_TRACKING_STEP;
}

/** Business rule: once paid and at destination there is no return (no refunds). */
export function nextTrackingStep(current: number): number {
  return Math.min(current + 1, FINAL_TRACKING_STEP);
}

/** Business rule: a product cannot be deleted while any order that references
 *  it (by SKU line) is still active — i.e. not yet delivered/at destination. */
export function productHasActiveOrders(orders: Order[], productId: string): boolean {
  return orders.some(
    order => !isDelivered(order) && order.items.some(item => item.productId === productId)
  );
}

/**
 * Estado de un pedido web pagado antes de su seguimiento: espera que una
 * tienda lo tome, o ya lo tomó una (la que lo prepara). Ventas en tienda: null.
 */
export function dispatchStatus(order: Order): string | null {
  if (order.method === 'tienda' || !order.paidAt) return null;
  if (isDelivered(order)) return null;
  if (order.dispatchedAt) return `Salió de la tienda ${order.dispatchStore ?? ''}`.trim();
  return order.dispatchStore
    ? `Lo prepara la tienda ${order.dispatchStore}`
    : 'Pago confirmado: esperando que una tienda lo tome';
}

/** En curso = pagado y aún no entregado; historial = entregado (o en destino). */
export function splitByProgress(orders: Order[]): { inProgress: Order[]; history: Order[] } {
  return {
    inProgress: orders.filter(o => !isDelivered(o)),
    history: orders.filter(o => isDelivered(o)),
  };
}
