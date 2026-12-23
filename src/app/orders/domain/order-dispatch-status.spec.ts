import { describe, expect, it } from 'vitest';
import { dispatchStatus, splitByProgress } from './order-tracking';
import { Order } from './order.model';

const order = (over: Partial<Order> = {}): Order => ({
  id: 'o1',
  code: 'RS-1',
  userId: 'u1',
  items: [],
  total: 100,
  method: 'motorizado',
  shipping: { fullName: 'Ana', phone: '987654321' },
  createdAt: '2026-12-16T10:00:00Z',
  qrExpiresAt: '2026-12-16T18:00:00Z',
  paidAt: '2026-12-16T11:00:00Z',
  trackingStep: 0,
  ...over,
});

describe('Estado del pedido web', () => {
  it('pagado y sin tienda: espera que una tienda lo tome', () => {
    expect(dispatchStatus(order())).toBe('Pago confirmado: esperando que una tienda lo tome');
  });

  it('tomado: dice qué tienda lo aceptó', () => {
    expect(dispatchStatus(order({ dispatchStore: 'T2' }))).toBe('Lo prepara la tienda T2');
    expect(dispatchStatus(order({ dispatchStore: 'T2', dispatchedAt: '2026-12-23T15:00:00Z' }))).toBe('Salió de la tienda T2');
  });

  it('entregado o venta en tienda: sin este estado', () => {
    expect(dispatchStatus(order({ trackingStep: 3 }))).toBeNull();
    expect(dispatchStatus(order({ method: 'tienda' }))).toBeNull();
  });

  it('separa en curso e historial', () => {
    const { inProgress, history } = splitByProgress([
      order({ id: 'a' }),
      order({ id: 'b', trackingStep: 3 }),
    ]);
    expect(inProgress.map(o => o.id)).toEqual(['a']);
    expect(history.map(o => o.id)).toEqual(['b']);
  });
});
