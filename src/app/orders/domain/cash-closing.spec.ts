import { cashClosing } from './cash-closing';
import { Order, PaymentMethod } from './order.model';

function sale(paymentMethod: PaymentMethod, total: number, extra: Partial<Order> = {}): Order {
  return {
    id: Math.random().toString(),
    status: 'DELIVERED',
    code: 'RS-0001',
    userId: 'u-1',
    items: [],
    total,
    method: 'tienda',
    shipping: { fullName: 'Clientes Varios', phone: '' },
    createdAt: '2026-12-15T15:00:00.000Z',
    qrExpiresAt: '2026-12-15T15:00:00.000Z',
    paidAt: '2026-12-15T15:00:00.000Z',
    trackingStep: 3,
    paymentMethod,
    ...extra,
  };
}

describe('cierre de caja', () => {
  it('splits the day into cash in the drawer and money by QR', () => {
    const closing = cashClosing([
      sale('efectivo', 89.9, { cashReceived: 100 }),
      sale('qr', 50),
      sale('mixto', 120, { cashReceived: 70, qrAmount: 50 }),
    ]);
    expect(closing.count).toBe(3);
    expect(closing.cash).toBe(159.9);
    expect(closing.qr).toBe(100);
    expect(closing.total).toBe(259.9);
    expect(closing.byMethod).toEqual({ efectivo: 1, qr: 1, mixto: 1 });
  });

  it('counts the sale total, not the bill the customer handed over', () => {
    expect(cashClosing([sale('efectivo', 45, { cashReceived: 100 })]).cash).toBe(45);
  });

  it('keeps voided sales apart from the totals', () => {
    const closing = cashClosing([
      sale('efectivo', 60),
      sale('qr', 30, { status: 'CANCELLED', voidedAt: '2026-12-15T16:00:00.000Z' }),
    ]);
    expect(closing.count).toBe(1);
    expect(closing.total).toBe(60);
    expect(closing.qr).toBe(0);
    expect(closing.voidedCount).toBe(1);
    expect(closing.voidedAmount).toBe(30);
  });

  it('is all zeros with no sales', () => {
    expect(cashClosing([]).total).toBe(0);
  });
});
