import { cleanSecurityCode, isSecurityCode, orderStage } from './order-stage';

const base = { status: 'PENDING' as const, paidAt: undefined, trackingStep: 0 };

describe('orderStage', () => {
  it('sigue el camino del pedido web', () => {
    expect(orderStage(base)).toBe('por-pagar');
    expect(orderStage({ ...base, paymentStatus: 'REVIEW' })).toBe('pendiente-confirmar');
    expect(orderStage({ ...base, status: 'PAID', paidAt: '2026-12-23T15:00:00Z' })).toBe(
      'pendiente-despachar',
    );
    expect(
      orderStage({ ...base, status: 'PAID', paidAt: 'x', trackingStep: 1, dispatchedAt: 'y' }),
    ).toBe('despachado');
    expect(orderStage({ ...base, status: 'DELIVERED', paidAt: 'x', trackingStep: 3 })).toBe('entregado');
  });

  it('un pago rechazado vuelve a por pagar; vencido y cancelado aparte', () => {
    expect(orderStage({ ...base, paymentStatus: 'REJECTED' })).toBe('por-pagar');
    expect(orderStage({ ...base, status: 'EXPIRED' })).toBe('vencido');
    expect(orderStage({ ...base, status: 'CANCELLED', paymentStatus: 'REVIEW' })).toBe('cancelado');
  });
});

describe('código de seguridad de Yape', () => {
  it('son 3 dígitos exactos', () => {
    expect(isSecurityCode('427')).toBe(true);
    expect(isSecurityCode('42')).toBe(false);
    expect(isSecurityCode('4a7')).toBe(false);
  });

  it('el campo solo deja escribir 3 números', () => {
    expect(cleanSecurityCode('4-2 7 9')).toBe('427');
    expect(cleanSecurityCode('ab')).toBe('');
  });
});
