import { canGivePoints } from './counter-sale-points';
import { Order } from './order.model';

const now = new Date('2026-12-16T20:00:00Z');

function sale(overrides: Partial<Order> = {}): Order {
  return {
    id: 's-1', code: 'RS-1', userId: 'op', items: [], total: 84.9, method: 'tienda',
    shipping: { fullName: 'Clientes Varios', phone: '' }, createdAt: '2026-12-16T19:00:00Z',
    qrExpiresAt: '2026-12-16T19:00:00Z', paidAt: '2026-12-16T19:00:00Z', trackingStep: 3,
    status: 'DELIVERED', pointsAwarded: null, ...overrides,
  };
}

describe('Dar Puntos RedSport de una venta en caja', () => {
  it('la caja solo da puntos de ventas de hoy que aún no los dieron', () => {
    expect(canGivePoints(sale(), false, now)).toBe(true);
    expect(canGivePoints(sale({ paidAt: '2026-12-10T19:00:00Z' }), false, now)).toBe(false);
    expect(canGivePoints(sale({ pointsAwarded: { customer: 'Fab***', points: 84.9, reversed: false } }), false, now)).toBe(false);
    expect(canGivePoints(sale({ status: 'CANCELLED', voidedAt: '2026-12-16T19:30:00Z' }), false, now)).toBe(false);
  });

  it('la administradora puede darlos cualquier día, pero no a pedidos web', () => {
    expect(canGivePoints(sale({ paidAt: '2026-12-10T19:00:00Z' }), true, now)).toBe(true);
    expect(canGivePoints(sale({ method: 'motorizado' }), true, now)).toBe(false);
  });
});
