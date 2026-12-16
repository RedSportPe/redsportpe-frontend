import { DeliveryMethod } from './order.model';

/** Costo del envío por método en soles (lo configura la tienda en el API). */
export type ShippingFees = Record<'motorizado' | 'shalom', number>;

export const FREE_SHIPPING: ShippingFees = { motorizado: 0, shalom: 0 };

/** Lo que se suma al total por el envío del método elegido. */
export function shippingFeeFor(method: DeliveryMethod, fees: ShippingFees): number {
  return method === 'tienda' ? 0 : (fees[method] ?? 0);
}

/** Prendas + envío, en céntimos exactos para no arrastrar decimales. */
export function totalWithShipping(products: number, fee: number): number {
  return (Math.round(products * 100) + Math.round(fee * 100)) / 100;
}
