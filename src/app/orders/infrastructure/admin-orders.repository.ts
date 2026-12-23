import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Order, PaymentReviewStatus } from '../domain/order.model';
import { OrderResource, toOrder } from './orders.repository';

const API_URL = environment.apiUrl;

/** The full review of a payment, as the admin sees it */
export interface AdminPaymentReview {
  status: PaymentReviewStatus;
  operationReference: string | null;
  /** Solo después de confirmar: mientras está en revisión la administradora lo lee en su Yape */
  securityCode: string | null;
  /** El cliente ya escribió su código de seguridad */
  hasSecurityCode: boolean;
  amount: number | null;
  submittedAt: string | null;
  confirmedAt: string | null;
  reviewNote: string | null;
  reviewedBy: string | null;
}

/** Every order of the business, for the admin panel (role admin) */
@Injectable({ providedIn: 'root' })
export class AdminOrdersRepository {
  private http = inject(HttpClient);

  /** GET /api/admin/orders — web orders and counter sales, newest first */
  all(): Observable<Order[]> {
    return this.http
      .get<OrderResource[]>(`${API_URL}/admin/orders`)
      .pipe(map(list => list.map(toOrder)));
  }

  /** POST /api/admin/orders/:id/advance — one dispatch step forward (paid orders only) */
  advance(id: string): Observable<Order> {
    return this.http
      .post<OrderResource>(`${API_URL}/admin/orders/${id}/advance`, null)
      .pipe(map(toOrder));
  }

  /** POST /api/admin/orders/:id/points — gives an in-store sale (any day) its points */
  givePoints(id: string, customerId: string): Observable<Order> {
    return this.http
      .post<OrderResource>(`${API_URL}/admin/orders/${id}/points`, { customerId })
      .pipe(map(toOrder));
  }

  /** GET /api/admin/orders/:id/payment */
  payment(id: string): Observable<AdminPaymentReview> {
    return this.http
      .get<Partial<AdminPaymentReview> & { status: PaymentReviewStatus }>(
        `${API_URL}/admin/orders/${id}/payment`
      )
      .pipe(
        map(p => ({
          status: p.status,
          operationReference: p.operationReference ?? null,
          securityCode: p.securityCode ?? null,
          hasSecurityCode: p.hasSecurityCode === true,
          amount: p.amount != null ? Number(p.amount) : null,
          submittedAt: p.submittedAt ?? null,
          confirmedAt: p.confirmedAt ?? null,
          reviewNote: p.reviewNote ?? null,
          reviewedBy: p.reviewedBy ?? null,
        }))
      );
  }

  /** POST /api/admin/orders/:id/confirm-payment — the money arrived: order PAID, points credited */
  /** POST /api/admin/orders/:id/confirm-payment — con el código de seguridad que la
   *  administradora ve en su Yape y el monto que le llegó (operación opcional). */
  confirmPayment(
    id: string,
    securityCode: string,
    operationReference: string | null,
    amount: number,
  ): Observable<Order> {
    return this.http
      .post<OrderResource>(`${API_URL}/admin/orders/${id}/confirm-payment`, {
        securityCode,
        ...(operationReference ? { operationReference } : {}),
        amount,
      })
      .pipe(map(toOrder));
  }

  /** POST /api/admin/orders/:id/reject-payment — the customer can report another operation */
  rejectPayment(id: string, reason: string): Observable<unknown> {
    return this.http.post(`${API_URL}/admin/orders/${id}/reject-payment`, { reason });
  }

  /** DELETE /api/admin/orders/:id — cancels an order that was not delivered */
  cancel(id: string): Observable<Order> {
    return this.http.delete<OrderResource>(`${API_URL}/admin/orders/${id}`).pipe(map(toOrder));
  }
}
