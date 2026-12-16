import { FREE_SHIPPING, shippingFeeFor, totalWithShipping } from './shipping-fees';

describe('shipping fees', () => {
  it('devuelve el costo del método elegido', () => {
    const fees = { motorizado: 10, shalom: 8.5 };
    expect(shippingFeeFor('motorizado', fees)).toBe(10);
    expect(shippingFeeFor('shalom', fees)).toBe(8.5);
  });

  it('sin configuración el envío es gratis', () => {
    expect(shippingFeeFor('shalom', FREE_SHIPPING)).toBe(0);
  });

  it('suma prendas y envío sin errores de decimales', () => {
    expect(totalWithShipping(79.9, 10.1)).toBe(90);
    expect(totalWithShipping(0.1, 0.2)).toBe(0.3);
  });
});
