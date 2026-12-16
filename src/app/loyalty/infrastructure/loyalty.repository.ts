import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CustomerCard, PointsBook } from '../domain/loyalty.model';

const API_URL = environment.apiUrl;

/** Puntos RedSport on the API */
@Injectable({ providedIn: 'root' })
export class LoyaltyRepository {
  private http = inject(HttpClient);

  /** GET /api/loyalty/customers — cashier or admin: up to 5 customers, half hidden */
  findCustomers(query: string): Observable<CustomerCard[]> {
    return this.http.get<CustomerCard[]>(`${API_URL}/loyalty/customers`, {
      params: new HttpParams().set('query', query),
    });
  }

  /** GET /api/loyalty/me — customer: balance and last movements */
  mine(): Observable<PointsBook> {
    return this.http.get<PointsBook>(`${API_URL}/loyalty/me`);
  }
}
