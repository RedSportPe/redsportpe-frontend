import { Order } from './order.model';

/**
 * Etapa de un pedido web que ve el cliente, la tienda y la administradora:
 * por pagar → pendiente de confirmar (pago informado; solo la administradora
 * lo confirma) → pendiente de despachar (la tienda que tiene las prendas lo
 * prepara) → despachado → entregado. Más vencido y cancelado.
 */
export type OrderStage =
  | 'por-pagar'
  | 'pendiente-confirmar'
  | 'pendiente-despachar'
  | 'despachado'
  | 'entregado'
  | 'vencido'
  | 'cancelado';

export const ORDER_STAGE_LABELS: Record<OrderStage, string> = {
  'por-pagar': 'Por pagar',
  'pendiente-confirmar': 'Pendiente de confirmar',
  'pendiente-despachar': 'Pendiente de despachar',
  despachado: 'Despachado',
  entregado: 'Entregado',
  vencido: 'QR vencido',
  cancelado: 'Cancelado',
};

type StageInput = Pick<Order, 'status' | 'paidAt' | 'trackingStep' | 'paymentStatus' | 'dispatchedAt'>;

export function orderStage(order: StageInput): OrderStage {
  if (order.status === 'CANCELLED') return 'cancelado';
  if (order.status === 'DELIVERED' || order.trackingStep >= 3) return 'entregado';
  if (order.paidAt || order.status === 'PAID')
    return order.dispatchedAt || order.trackingStep >= 1 ? 'despachado' : 'pendiente-despachar';
  if (order.paymentStatus === 'REVIEW') return 'pendiente-confirmar';
  if (order.status === 'EXPIRED') return 'vencido';
  return 'por-pagar';
}

/** El código de seguridad de la constancia de Yape: exactamente 3 dígitos. */
export function isSecurityCode(value: string): boolean {
  return /^\d{3}$/.test(value.trim());
}

/** Deja solo dígitos y como máximo 3 (lo que se escribe en el campo del código). */
export function cleanSecurityCode(value: string): string {
  return value.replace(/\D/g, '').slice(0, 3);
}
