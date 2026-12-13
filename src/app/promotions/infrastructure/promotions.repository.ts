import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Promotion } from '../domain/promotion.model';

const API_URL = environment.apiUrl;

/** The API's promotion JSON */
export interface PromotionResource {
  id: string;
  productId: string;
  discountAmount: number;
  endsAt: string | null;       // YYYY-MM-DD, inclusive
  maxUnits: number | null;
  unitsSold: number;
  reservedUnits: number;       // held by orders that are still waiting for payment
  cancelled: boolean;
  active: boolean;
  version: number;
}

/** Units held by unpaid orders can't be sold to anyone else either,
 *  so they count as taken for "quedan X a precio promo". */
export function toPromotion(resource: PromotionResource): Promotion {
  return {
    id: resource.id,
    productId: resource.productId,
    discountAmount: resource.discountAmount,
    endsAt: resource.endsAt ?? undefined,
    maxUnits: resource.maxUnits ?? undefined,
    unitsSold: (resource.unitsSold ?? 0) + (resource.reservedUnits ?? 0),
  };
}

@Injectable({ providedIn: 'root' })
export class PromotionsRepository {
  private http = inject(HttpClient);

  /** GET /api/promotions — only the promotions that apply today */
  getPromotions(): Observable<Promotion[]> {
    return this.http
      .get<PromotionResource[]>(`${API_URL}/promotions`)
      .pipe(map(list => list.map(toPromotion)));
  }

  /** GET /api/admin/promotions — every promotion, also expired or sold out
   *  (cancelled ones are gone for good, so they are left out) */
  getAdminPromotions(): Observable<Promotion[]> {
    return this.http
      .get<PromotionResource[]>(`${API_URL}/admin/promotions`)
      .pipe(map(list => list.filter(p => !p.cancelled).map(toPromotion)));
  }

  /** POST /api/admin/promotions */
  create(data: { productId: string; discountAmount: number; endsAt?: string; maxUnits?: number }): Observable<Promotion> {
    return this.http
      .post<PromotionResource>(`${API_URL}/admin/promotions`, {
        productId: data.productId,
        discountAmount: data.discountAmount,
        endsAt: data.endsAt ?? null,
        maxUnits: data.maxUnits ?? null,
      })
      .pipe(map(toPromotion));
  }

  /** DELETE /api/admin/promotions/:id — the promo ends now */
  cancel(id: string): Observable<unknown> {
    return this.http.delete(`${API_URL}/admin/promotions/${id}`);
  }
}
