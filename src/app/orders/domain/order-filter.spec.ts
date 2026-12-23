import { EMPTY_ORDER_FILTER, OrderFilter, filterOrders, isFilterActive } from './order-filter';
import { Order } from './order.model';

function order(overrides: Partial<Order>): Order {
  return {
    id: 'o', code: 'RS-AAA', userId: 'u', items: [], total: 100, method: 'motorizado',
    shipping: { fullName: 'Ana Pérez', phone: '999111222' },
    createdAt: '2026-12-10T15:00:00', qrExpiresAt: '2026-12-10T23:00:00', trackingStep: 0,
    status: 'PENDING',
    ...overrides,
  };
}

const f = (over: Partial<OrderFilter>): OrderFilter => ({ ...EMPTY_ORDER_FILTER, ...over });

describe('filterOrders (admin Pedidos)', () => {
  const orders = [
    order({ id: '1', code: 'RS-WEB1', status: 'PENDING' }),
    order({ id: '2', code: 'RS-WEB2', status: 'EXPIRED', createdAt: '2026-12-12T10:00:00' }),
    order({ id: '3', code: 'RS-WEB3', status: 'PAID', shipping: { fullName: 'Luis Rojas', phone: '988777666' },
      items: [{ sku: 'RS-CJCN-H-L-ROJ-T3', productId: 'p', name: 'x', imageUrl: '', size: 'L', color: 'ROJ',
        catalogPrice: 50, unitPrice: 50, quantity: 1, maxStock: 1 }] }),
    order({ id: '4', code: 'RS-POS4', status: 'DELIVERED', method: 'tienda', boletaNumber: 'B001-00000007',
      createdAt: '2026-12-14T09:00:00' }),
    order({ id: '5', code: 'RS-WEB5', status: 'CANCELLED' }),
  ];
  const ids = (list: Order[]) => list.map(o => o.id);

  it('with no filter shows everything', () => {
    expect(ids(filterOrders(orders, EMPTY_ORDER_FILTER))).toEqual(['1', '2', '3', '4', '5']);
    expect(isFilterActive(EMPTY_ORDER_FILTER)).toBe(false);
  });

  it('filters by state: por pagar includes expired QR', () => {
    expect(ids(filterOrders(orders, f({ status: 'por-pagar' })))).toEqual(['1', '2']);
    expect(ids(filterOrders(orders, f({ status: 'por-despachar' })))).toEqual(['3']);
    expect(ids(filterOrders(orders, f({ status: 'entregados' })))).toEqual(['4']);
    expect(ids(filterOrders(orders, f({ status: 'cancelados' })))).toEqual(['5']);
  });

  it('separa lo pendiente de confirmar, por despachar y despachado', () => {
    const list = [
      order({ id: 'a', status: 'PENDING', paymentStatus: 'REVIEW' }),
      order({ id: 'b', status: 'PENDING' }),
      order({ id: 'c', status: 'PAID', trackingStep: 0 }),
      order({ id: 'd', status: 'PAID', trackingStep: 1 }),
    ];
    expect(ids(filterOrders(list, f({ status: 'por-confirmar' })))).toEqual(['a']);
    expect(ids(filterOrders(list, f({ status: 'por-pagar' })))).toEqual(['b']);
    expect(ids(filterOrders(list, f({ status: 'por-despachar' })))).toEqual(['c']);
    expect(ids(filterOrders(list, f({ status: 'despachados' })))).toEqual(['d']);
  });

  it('filters by channel', () => {
    expect(ids(filterOrders(orders, f({ channel: 'tienda' })))).toEqual(['4']);
    expect(filterOrders(orders, f({ channel: 'web' })).length).toBe(4);
  });

  it('filters by local creation date, both ends inclusive', () => {
    expect(ids(filterOrders(orders, f({ from: '2026-12-12', to: '2026-12-14' })))).toEqual(['2', '4']);
  });

  it('searches code, boleta, customer, phone and SKU', () => {
    expect(ids(filterOrders(orders, f({ query: 'web3' })))).toEqual(['3']);
    expect(ids(filterOrders(orders, f({ query: 'b001-00000007' })))).toEqual(['4']);
    expect(ids(filterOrders(orders, f({ query: 'luis' })))).toEqual(['3']);
    expect(ids(filterOrders(orders, f({ query: '988777' })))).toEqual(['3']);
    expect(ids(filterOrders(orders, f({ query: '-t3' })))).toEqual(['3']);
    expect(isFilterActive(f({ query: 'x' }))).toBe(true);
  });
});
