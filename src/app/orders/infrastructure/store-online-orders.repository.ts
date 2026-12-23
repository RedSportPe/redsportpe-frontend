import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { mediaUrl } from '../../catalog/infrastructure/product.mapper';
import { StoreOnlineOrder } from '../domain/store-online-order.model';

const API_URL = environment.apiUrl;

interface StoreOnlineOrderResource extends Omit<StoreOnlineOrder, 'shipping' | 'items'> {
  shipping: {
    fullName: string;
    phone: string | null;
    doc?: string | null;
    address: string | null;
    district: string | null;
    province?: string | null;
    department?: string | null;
    reference?: string | null;
    agency: string | null;
  };
  items: { sku: string; productName: string; imageUrl: string | null; quantity: number; unitPrice: number; store?: string | null }[];
}

export function toStoreOnlineOrder(r: StoreOnlineOrderResource): StoreOnlineOrder {
  const s = r.shipping;
  return {
    ...r,
    role: r.role ?? (r.dispatchStore ? (r.takenByMyStore ? 'dispatch' : 'helper') : 'take'),
    takenByMyStore: r.takenByMyStore === true,
    dispatchedAt: r.dispatchedAt ?? null,
    dispatchedBy: r.dispatchedBy ?? null,
    canDispatch: r.canDispatch === true,
    dispatchStore: r.dispatchStore ?? null,
    dispatchTakenAt: r.dispatchTakenAt ?? null,
    dispatchTakenBy: r.dispatchTakenBy ?? null,
    canTake: r.canTake === true,
    missing: r.missing ?? [],
    shipping: {
      fullName: s.fullName,
      phone: s.phone ?? '',
      doc: s.doc ?? undefined,
      address: s.address ?? undefined,
      district: s.district ?? undefined,
      province: s.province ?? undefined,
      department: s.department ?? undefined,
      reference: s.reference ?? undefined,
      agency: s.agency ?? undefined,
    },
    items: r.items.map(i => ({ ...i, imageUrl: mediaUrl(i.imageUrl), store: i.store ?? null })),
  };
}

/** /api/operator/online-orders: pedidos web pagados por tomar y los tomados por esta tienda. */
@Injectable({ providedIn: 'root' })
export class StoreOnlineOrdersRepository {
  private http = inject(HttpClient);

  list(): Observable<StoreOnlineOrder[]> {
    return this.http
      .get<StoreOnlineOrderResource[]>(`${API_URL}/operator/online-orders`)
      .pipe(map(list => list.map(toStoreOnlineOrder)));
  }

  /** POST /api/operator/online-orders/:id/dispatch — la tienda lo marca despachado. */
  dispatch(id: string): Observable<unknown> {
    return this.http.post(`${API_URL}/operator/online-orders/${id}/dispatch`, null);
  }

  /** POST /api/operator/online-orders/:id/take — la tienda toma el pedido. */
  take(id: string): Observable<unknown> {
    return this.http.post(`${API_URL}/operator/online-orders/${id}/take`, null);
  }
}
