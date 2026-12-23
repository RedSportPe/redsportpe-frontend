import { isFullRenewal, notRenewedText, OrderRenewal, renewalHeadline } from './order-renewal';

const renewed = (sku: string) => ({ sku, productName: sku, imageUrl: null, quantity: 1, unitPrice: 10 });
const left = (sku: string, reason: 'SIN_STOCK' | 'NO_DISPONIBLE', available = 0, quantity = 1) => ({
  sku, productName: sku, imageUrl: null, quantity, reason, available,
});

describe('order renewal', () => {
  it('counts what came back over what was asked', () => {
    const all: OrderRenewal = { requested: 5, renewed: ['A', 'B', 'C', 'D', 'E'].map(renewed), notRenewed: [] };
    expect(renewalHeadline(all)).toBe('5 de 5 prendas renovadas');
    expect(isFullRenewal(all)).toBe(true);

    const part: OrderRenewal = { requested: 5, renewed: ['A', 'B', 'C', 'D'].map(renewed), notRenewed: [left('E', 'SIN_STOCK')] };
    expect(renewalHeadline(part)).toBe('4 de 5 prendas renovadas');
    expect(isFullRenewal(part)).toBe(false);
  });

  it('says plainly when nothing could be renewed', () => {
    const none: OrderRenewal = { requested: 2, renewed: [], notRenewed: [left('A', 'SIN_STOCK'), left('B', 'NO_DISPONIBLE')] };
    expect(renewalHeadline(none)).toBe('No se pudo renovar ninguna de las 2 prendas');
    expect(isFullRenewal(none)).toBe(false);
  });

  it('explains each garment left out', () => {
    expect(notRenewedText(left('A', 'NO_DISPONIBLE'))).toBe('Ya no está disponible en la tienda.');
    expect(notRenewedText(left('A', 'SIN_STOCK', 0))).toBe('Sin stock.');
    expect(notRenewedText(left('A', 'SIN_STOCK', 1, 3))).toBe('Sin stock suficiente: pediste 3 y quedan 1 unidad.');
  });
});
