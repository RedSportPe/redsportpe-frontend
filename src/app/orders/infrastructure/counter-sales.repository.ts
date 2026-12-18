import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Order, PaymentMethod } from '../domain/order.model';
import { OrderResource, toOrder } from './orders.repository';
import { mediaUrl } from '../../catalog/infrastructure/product.mapper';

const API_URL = environment.apiUrl;

/** What the register sends. The API prices every line, picks the tienda,
 *  the seller and the boleta number from the operator's session. */
export interface CounterSaleRequest {
  customerName: string | null;
  customerDoc: string | null;
  paymentMethod: PaymentMethod;
  cashReceived: number | null;
  qrAmount: number | null;
  /** Only when the whole ticket was negotiated ("todo por S/150") */
  total: number | null;
  discountReason: string | null;
  /** unitPrice only on lines whose price was negotiated */
  items: { sku: string; quantity: number; unitPrice?: number }[];
  /** The customer account that gets the Puntos RedSport (null = nobody) */
  pointsCustomerId: string | null;
}

/** The printed boleta's data, kept by the API */
export interface CounterReceipt {
  boletaNumber: string;
  customerName: string;
  customerDoc: string;
  amountInWords: string;
  storeAddress: string | null;
  printedAt: string;
  reprintCount: number;
  order: Order;
}

/** The tienda's own Yape/Plin QR for the register (null when not uploaded yet) */
export interface StorePaymentQr {
  imageUrl: string | null;
  recipient: string | null;
}

interface ReceiptResource {
  receipt: Omit<CounterReceipt, 'order'> & { orderId: string };
  order: OrderResource;
}

/** The tienda's register (role operator) */
@Injectable({ providedIn: 'root' })
export class CounterSalesRepository {
  private http = inject(HttpClient);

  /** POST /api/operator/sales — born PAID and DELIVERED, with its boleta number */
  sell(request: CounterSaleRequest, idempotencyKey: string): Observable<Order> {
    return this.http
      .post<OrderResource>(`${API_URL}/operator/sales`, request, {
        headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
      })
      .pipe(map(toOrder));
  }

  /** GET /api/operator/sales — every sale of the operator's tienda, newest first */
  list(): Observable<Order[]> {
    return this.http
      .get<OrderResource[]>(`${API_URL}/operator/sales`)
      .pipe(map(list => list.map(toOrder)));
  }

  /** POST /api/operator/sales/:id/void — same-day only, with a reason; stock goes back */
  void(id: string, reason: string): Observable<Order> {
    return this.http
      .post<OrderResource>(`${API_URL}/operator/sales/${id}/void`, { reason })
      .pipe(map(toOrder));
  }

  /** POST /api/operator/sales/:id/points — gives a sale of today its points */
  givePoints(id: string, customerId: string): Observable<Order> {
    return this.http
      .post<OrderResource>(`${API_URL}/operator/sales/${id}/points`, { customerId })
      .pipe(map(toOrder));
  }

  /** GET /api/operator/sales/payment-qr — the QR the admin uploaded for this tienda */
  paymentQr(): Observable<StorePaymentQr> {
    return this.http
      .get<{ imageUrl: string | null; recipient: string | null }>(`${API_URL}/operator/sales/payment-qr`)
      .pipe(map(r => ({ imageUrl: r.imageUrl ? mediaUrl(r.imageUrl) : null, recipient: r.recipient ?? null })));
  }

  /** GET /api/operator/sales/:id/receipt */
  receipt(id: string): Observable<CounterReceipt> {
    return this.http
      .get<ReceiptResource>(`${API_URL}/operator/sales/${id}/receipt`)
      .pipe(
        map(r => ({
          boletaNumber: r.receipt.boletaNumber,
          customerName: r.receipt.customerName,
          customerDoc: r.receipt.customerDoc,
          amountInWords: r.receipt.amountInWords,
          storeAddress: r.receipt.storeAddress ?? null,
          printedAt: r.receipt.printedAt,
          reprintCount: r.receipt.reprintCount,
          order: toOrder(r.order),
        }))
      );
  }
}
