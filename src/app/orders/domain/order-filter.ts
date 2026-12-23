import { Order } from './order.model';

/** Admin order list filters (Pedidos). All run in the browser over the loaded list. */
export type OrderStatusFilter =
  | 'todos' | 'por-pagar' | 'por-confirmar' | 'por-despachar' | 'despachados' | 'entregados' | 'cancelados';
export type OrderChannelFilter = 'todos' | 'web' | 'tienda';

export interface OrderFilter {
  status: OrderStatusFilter;
  channel: OrderChannelFilter;
  /** YYYY-MM-DD, inclusive, compared with the order's LOCAL creation date */
  from: string;
  to: string;
  /** Code, boleta, customer name, phone or SKU (case-insensitive) */
  query: string;
}

export const EMPTY_ORDER_FILTER: OrderFilter = {
  status: 'todos', channel: 'todos', from: '', to: '', query: '',
};

export const STATUS_FILTER_LABELS: Record<OrderStatusFilter, string> = {
  'todos': 'Todos',
  'por-pagar': 'Por pagar',
  'por-confirmar': 'Pendiente de confirmar',
  'por-despachar': 'Pendiente de despachar',
  'despachados': 'Despachados',
  'entregados': 'Entregados',
  'cancelados': 'Cancelados',
};

function matchesStatus(order: Order, status: OrderStatusFilter): boolean {
  switch (status) {
    case 'por-pagar':
      return (order.status === 'PENDING' && order.paymentStatus !== 'REVIEW') || order.status === 'EXPIRED';
    case 'por-confirmar': return order.status === 'PENDING' && order.paymentStatus === 'REVIEW';
    case 'por-despachar': return order.status === 'PAID' && order.trackingStep === 0;
    case 'despachados': return order.status === 'PAID' && order.trackingStep >= 1;
    case 'entregados': return order.status === 'DELIVERED';
    case 'cancelados': return order.status === 'CANCELLED';
    default: return true;
  }
}

/** Local calendar day of an ISO instant (the panel runs in Lima) */
export function localDay(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function filterOrders(orders: Order[], filter: OrderFilter): Order[] {
  const term = filter.query.trim().toLowerCase();
  return orders.filter(order => {
    if (!matchesStatus(order, filter.status)) return false;
    if (filter.channel === 'web' && order.method === 'tienda') return false;
    if (filter.channel === 'tienda' && order.method !== 'tienda') return false;
    const day = localDay(order.createdAt);
    if (filter.from && day < filter.from) return false;
    if (filter.to && day > filter.to) return false;
    if (!term) return true;
    const text = [order.code, order.boletaNumber, order.shipping.fullName, order.shipping.phone]
      .filter(Boolean).join(' ').toLowerCase();
    return text.includes(term) || order.items.some(i => i.sku.toLowerCase().includes(term));
  });
}

export function isFilterActive(filter: OrderFilter): boolean {
  return filter.status !== 'todos' || filter.channel !== 'todos'
    || !!filter.from || !!filter.to || filter.query.trim() !== '';
}
