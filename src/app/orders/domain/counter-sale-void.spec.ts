import { canVoid, isVoided } from './counter-sale-void';
import { Order } from './order.model';

function sale(overrides: Partial<Order> = {}): Order {
  const now = new Date();
  return {
    id: 's-1',
    status: 'DELIVERED',
    code: 'RS-0001',
    userId: 'u-1',
    items: [],
    total: 90,
    method: 'tienda',
    shipping: { fullName: 'Clientes Varios', phone: '' },
    createdAt: now.toISOString(),
    qrExpiresAt: now.toISOString(),
    paidAt: now.toISOString(),
    trackingStep: 3,
    ...overrides,
  };
}

describe('anular una venta de caja', () => {
  it('lets the operator void a paid counter sale of today', () => {
    expect(canVoid(sale())).toBe(true);
  });

  it('refuses a sale of another day', () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    expect(canVoid(sale({ paidAt: yesterday.toISOString() }))).toBe(false);
  });

  it('refuses a sale that is already voided, or that is not a counter sale', () => {
    expect(canVoid(sale({ status: 'CANCELLED', voidedAt: new Date().toISOString() }))).toBe(false);
    expect(canVoid(sale({ method: 'motorizado' }))).toBe(false);
    expect(canVoid(sale({ paidAt: undefined }))).toBe(false);
  });

  it('marks a sale voided by its stamp or its CANCELLED status', () => {
    expect(isVoided(sale())).toBe(false);
    expect(isVoided(sale({ voidedAt: '2026-12-15T15:00:00.000Z' }))).toBe(true);
    expect(isVoided(sale({ status: 'CANCELLED' }))).toBe(true);
  });
});
