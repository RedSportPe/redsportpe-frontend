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
}
