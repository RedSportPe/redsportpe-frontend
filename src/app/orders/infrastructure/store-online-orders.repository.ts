import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { mediaUrl } from '../../catalog/infrastructure/product.mapper';
import { StoreOnlineOrder } from '../domain/store-online-order.model';

const API_URL = environment.apiUrl;

interface StoreOnlineOrderResource extends Omit<StoreOnlineOrder, 'shipping' | 'items'> {
  shipping: { fullName: string; phone: string | null; address: string | null; district: string | null; agency: string | null };
  items: { sku: string; productName: string; imageUrl: string | null; quantity: number; unitPrice: number }[];
}

export function toStoreOnlineOrder(r: StoreOnlineOrderResource): StoreOnlineOrder {
  return {
    ...r,
    shipping: {
      fullName: r.shipping.fullName,
      phone: r.shipping.phone ?? '',
      address: r.shipping.address ?? undefined,
      district: r.shipping.district ?? undefined,
      agency: r.shipping.agency ?? undefined,
    },
    items: r.items.map(i => ({ ...i, imageUrl: mediaUrl(i.imageUrl) })),
  };
}

/** GET /api/operator/online-orders — paid, undelivered web orders with SKUs of
 *  the operator's tienda, oldest first (role operator; the API picks the tienda). */
@Injectable({ providedIn: 'root' })
export class StoreOnlineOrdersRepository {
  private http = inject(HttpClient);

  list(): Observable<StoreOnlineOrder[]> {
    return this.http
      .get<StoreOnlineOrderResource[]>(`${API_URL}/operator/online-orders`)
      .pipe(map(list => list.map(toStoreOnlineOrder)));
  }
}
