import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Order, PaymentMethod } from '../domain/order.model';
import { OrderResource, toOrder } from './orders.repository';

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

/** The operator's own tienda, as GET /operator/store gives it */
export interface OperatorStore {
  code: string;
  name: string;
  /** Regateo cap in % (null = no cap) */
  maxDiscountPercent: number | null;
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

  /** GET /api/operator/store — the tienda of this caja and its regateo cap */
  myStore(): Observable<OperatorStore> {
    return this.http.get<OperatorStore>(`${API_URL}/operator/store`).pipe(
      map(s => ({ code: s.code, name: s.name, maxDiscountPercent: s.maxDiscountPercent ?? null }))
    );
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
