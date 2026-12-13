import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

const API_URL = environment.apiUrl;

/** One line of the customer's saved cart: the API keeps only the SKU and the units */
export interface CartLine {
  sku: string;
  quantity: number;
}

interface CartLineResource {
  sku: string;
  quantity: number;
}

/** The cart saved in the customer's account (GET/PUT/DELETE /api/cart).
 *  It follows them to another device; prices are always taken from the catalog. */
@Injectable({ providedIn: 'root' })
export class CartRepository {
  private http = inject(HttpClient);

  get(): Observable<CartLine[]> {
    return this.http
      .get<CartLineResource[]>(`${API_URL}/cart`)
      .pipe(map(lines => (lines ?? []).map(l => ({ sku: l.sku, quantity: l.quantity }))));
  }

  /** Replaces the whole saved cart (an empty list empties it) */
  replace(lines: CartLine[]): Observable<unknown> {
    return this.http.put(`${API_URL}/cart`, { items: lines });
  }
}
