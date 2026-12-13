import { OrderResource } from './orders.repository';

/** An API order for the tests (role customer, unpaid, one casaca) */
export function orderResource(overrides: Partial<OrderResource> = {}): OrderResource {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    code: 'RS-0001',
    userId: 'u-1',
    status: 'PENDING',
    method: 'motorizado',
    total: 84.9,
    subtotal: null,
    discountReason: null,
    shipping: { fullName: 'Rosa', phone: '987654321', address: 'Av. Sol 1', district: 'Lince', agency: null },
    createdAt: '2026-12-13T10:00:00.000Z',
    qrExpiresAt: '2026-12-13T18:00:00.000Z',
    paidAt: null,
    deliveryDate: null,
    trackingStep: 0,
    paymentMethod: null,
    cashReceived: null,
    qrAmount: null,
    sellerName: null,
    storeCode: null,
    boletaNumber: null,
    customerDoc: null,
    items: [
      {
        productId: 'p-1',
        sku: 'RS-CJCN-H-M-NEG-T3',
        productName: 'Casaca prueba',
        imageUrl: null,
        quantity: 1,
        unitPrice: 84.9,
        catalogPrice: 89.9,
      },
    ],
    version: 1,
    ...overrides,
  } as OrderResource;
}
