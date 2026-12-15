import { DeliveryMethod, ShippingDetails } from './order.model';

/** A paid web order as ONE tienda's register sees it: only the lines whose SKU
 *  belongs to that tienda (it holds their stock) and its part of the money.
 *  otherStores lists the tiendas that prepare the rest of the same order. */
export interface StoreOnlineOrder {
  id: string;
  code: string;
  method: DeliveryMethod;
  paidAt: string;
  deliveryDate: string | null;
  trackingStep: number;
  shipping: ShippingDetails;
  storeTotal: number;
  otherStores: string[];
  items: { sku: string; productName: string; imageUrl: string; quantity: number; unitPrice: number }[];
}
