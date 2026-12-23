import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  DeliveryMethod,
  Order,
  OrderStatus,
  PaymentInstructions,
  PaymentMethod,
  PaymentReview,
  PaymentReviewStatus,
} from '../domain/order.model';
import { CartItem } from '../domain/cart-item.model';
import { mediaUrl } from '../../catalog/infrastructure/product.mapper';
import { OrderRenewal, RenewalOutcome } from '../domain/order-renewal';

const API_URL = environment.apiUrl;

/** The API's OrderResource (same JSON the Java backend sent) */
export interface OrderResource {
  id: string;
  code: string;
  userId: string;
  status: OrderStatus;
  method: DeliveryMethod;
  total: number;
  subtotal: number | null;
  shippingCost?: number | null;
  discountReason: string | null;
  shipping: {
    fullName: string;
    phone: string | null;
    address: string | null;
    district: string | null;
    province?: string | null;
    department?: string | null;
    reference?: string | null;
    agency: string | null;
  };
  /** Tienda que tomó el pedido web (ausente en APIs anteriores) */
  dispatchStore?: string | null;
  dispatchTakenAt?: string | null;
  dispatchedAt?: string | null;
  /** Solo en las listas (GET /orders, /admin/orders) */
  paymentStatus?: PaymentReviewStatus | null;
  createdAt: string;
  qrExpiresAt: string | null;
  paidAt: string | null;
  deliveryDate: string | null;
  trackingStep: number;
  paymentMethod: PaymentMethod | null;
  cashReceived: number | null;
  qrAmount: number | null;
  sellerName: string | null;
  storeCode: string | null;
  boletaNumber: string | null;
  customerDoc: string | null;
  /** Counter sales voided the same day (absent on older APIs) */
  voidedAt?: string | null;
  voidReason?: string | null;
  /** In-store sales: points given to a customer (absent on older APIs) */
  pointsAwarded?: { customer: string; points: number; reversed: boolean } | null;
  items: {
    productId: string;
    sku: string;
    productName: string;
    imageUrl: string | null;
    quantity: number;
    unitPrice: number;
    catalogPrice: number;
  }[];
  version: number;
}

/** POST /orders: las prendas y, si el cliente los llenó en el checkout, sus datos de entrega. */
export interface CheckoutRequest {
  items: { sku: string; quantity: number }[];
  /** Datos llenados en el checkout. Sin ellos, el API usa los de Mi cuenta. */
  delivery?: CheckoutDeliveryRequest;
  /** true = reemplaza los datos que ya tenía en Mi cuenta */
  saveToProfile?: boolean;
}

export interface CheckoutDeliveryRequest {
  fullName: string;
  method: 'motorizado' | 'shalom';
  phone: string;
  dni: string;
  ubigeo: string;
  address: string;
  reference: string;
  agencyId: string | null;
}

const opt = <T>(value: T | null | undefined): T | undefined => value ?? undefined;

/** SKU = BRAND-PRODUCT-GENDER-SIZE-COLOR-STORE: size and color travel inside it */
function skuPart(sku: string, index: number): string {
  return sku.split('-')[index] ?? '';
}

export function toOrder(r: OrderResource): Order {
  const items: CartItem[] = (r.items ?? []).map(i => ({
    sku: i.sku,
    productId: i.productId,
    name: i.productName,
    imageUrl: mediaUrl(i.imageUrl),
    size: skuPart(i.sku, 3),
    color: skuPart(i.sku, 4),
    catalogPrice: i.catalogPrice,
    unitPrice: i.unitPrice,
    quantity: i.quantity,
    maxStock: i.quantity,
  }));
  return {
    id: r.id,
    status: r.status,
    code: r.code,
    userId: r.userId,
    items,
    total: r.total,
    shippingCost: opt(r.shippingCost),
    method: r.method,
    shipping: {
      fullName: r.shipping?.fullName ?? '',
      phone: r.shipping?.phone ?? '',
      address: opt(r.shipping?.address),
      district: opt(r.shipping?.district),
      province: opt(r.shipping?.province),
      department: opt(r.shipping?.department),
      reference: opt(r.shipping?.reference),
      doc: opt(r.customerDoc),
      agency: opt(r.shipping?.agency),
    },
    createdAt: r.createdAt,
    qrExpiresAt: r.qrExpiresAt ?? r.createdAt,
    paidAt: opt(r.paidAt),
    deliveryDate: opt(r.deliveryDate),
    trackingStep: r.trackingStep,
    paymentMethod: opt(r.paymentMethod),
    cashReceived: opt(r.cashReceived),
    qrAmount: opt(r.qrAmount),
    sellerName: opt(r.sellerName),
    storeCode: opt(r.storeCode),
    boletaNumber: opt(r.boletaNumber),
    customerDoc: opt(r.customerDoc),
    subtotal: opt(r.subtotal),
    discountReason: opt(r.discountReason),
    voidedAt: opt(r.voidedAt),
    voidReason: opt(r.voidReason),
    dispatchStore: opt(r.dispatchStore),
    dispatchTakenAt: opt(r.dispatchTakenAt),
    dispatchedAt: opt(r.dispatchedAt),
    paymentStatus: opt(r.paymentStatus),
    pointsAwarded: r.pointsAwarded ?? null,
  };
}

/** The customer's web orders and their QR payment (role customer) */
@Injectable({ providedIn: 'root' })
export class OrdersRepository {
  private http = inject(HttpClient);

  /** GET /api/orders — every order of the signed-in customer, newest first */
  myOrders(): Observable<Order[]> {
    return this.http
      .get<OrderResource[]>(`${API_URL}/orders`)
      .pipe(map(list => list.map(toOrder)));
  }

  /** GET /api/orders/:id */
  get(id: string): Observable<Order> {
    return this.http.get<OrderResource>(`${API_URL}/orders/${id}`).pipe(map(toOrder));
  }

  /** POST /api/orders — the API prices every line and holds the stock for 8 hours.
   *  The Idempotency-Key makes a double click create one order, not two. */
  checkout(request: CheckoutRequest, idempotencyKey: string): Observable<Order> {
    return this.http
      .post<OrderResource>(
        `${API_URL}/orders`,
        request,
        { headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }) }
      )
      .pipe(map(toOrder));
  }

  /** POST /api/orders/:id/renew-qr — expired order: every garment still for sale with
   *  stock is asked again (today's prices, 8 more hours); `renewal` lists what came back
   *  and what stayed out. The Yape QR is the store's fixed one, it doesn't change. */
  renewQr(id: string): Observable<RenewalOutcome> {
    return this.http
      .post<OrderResource & { renewal?: OrderRenewal }>(`${API_URL}/orders/${id}/renew-qr`, null)
      .pipe(map(resource => toRenewalOutcome(resource)));
  }

  /** DELETE /api/orders/:id — cancels an unpaid order and gives the stock back */
  cancel(id: string): Observable<Order> {
    return this.http.delete<OrderResource>(`${API_URL}/orders/${id}`).pipe(map(toOrder));
  }

  /** GET /api/orders/:id/payment-instructions — the store's Yape/Plin QR (503 if not configured) */
  paymentInstructions(id: string): Observable<PaymentInstructions> {
    return this.http
      .get<PaymentInstructions>(`${API_URL}/orders/${id}/payment-instructions`)
      .pipe(
        map(p => ({
          amount: p.amount,
          recipient: p.recipient,
          yapePhone: p.yapePhone ?? null,
          qrImageUrl: mediaUrl(p.qrImageUrl),
          expiresAt: p.expiresAt,
        }))
      );
  }

  /** GET /api/orders/:id/payment — where the review of the payment stands */
  payment(id: string): Observable<PaymentReview> {
    return this.http.get<PaymentReview & { status: PaymentReviewStatus }>(
      `${API_URL}/orders/${id}/payment`
    ).pipe(
      map(p => ({
        status: p.status,
        operationReference: p.operationReference ?? null,
        securityCode: p.securityCode ?? null,
        submittedAt: p.submittedAt ?? null,
        reviewNote: p.reviewNote ?? null,
      }))
    );
  }

  /** POST /api/orders/:id/payment-submission — the customer reports the Yape
   *  security code (3 digits, required) and, if they want, the operation number */
  submitPayment(id: string, securityCode: string, operationReference: string | null): Observable<Order> {
    return this.http
      .post<OrderResource>(`${API_URL}/orders/${id}/payment-submission`, {
        securityCode,
        ...(operationReference ? { operationReference } : {}),
      })
      .pipe(map(toOrder));
  }
}

/** The order plus its renewal summary (older APIs send no summary: everything came back) */
export function toRenewalOutcome(resource: OrderResource & { renewal?: OrderRenewal }): RenewalOutcome {
  const order = toOrder(resource);
  const renewal: OrderRenewal = resource.renewal
    ? {
        requested: resource.renewal.requested,
        renewed: resource.renewal.renewed.map(l => ({ ...l, imageUrl: mediaUrl(l.imageUrl) })),
        notRenewed: resource.renewal.notRenewed.map(l => ({ ...l, imageUrl: mediaUrl(l.imageUrl) })),
      }
    : {
        requested: order.items.length,
        renewed: order.items.map(i => ({
          sku: i.sku, productName: i.name, imageUrl: i.imageUrl, quantity: i.quantity, unitPrice: i.unitPrice,
        })),
        notRenewed: [],
      };
  return { order, renewal };
}
