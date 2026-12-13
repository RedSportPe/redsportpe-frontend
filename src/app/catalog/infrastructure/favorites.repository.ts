import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

const API_URL = environment.apiUrl;

/** The customer's hearted products, saved in their account (needs a session) */
@Injectable({ providedIn: 'root' })
export class FavoritesRepository {
  private http = inject(HttpClient);

  /** GET /api/favorites — the ids of the hearted products */
  getFavoriteIds(): Observable<string[]> {
    return this.http.get<string[]>(`${API_URL}/favorites`);
  }

  /** PUT /api/favorites/:id — hearting twice is harmless */
  add(productId: string): Observable<void> {
    return this.http
      .put(`${API_URL}/favorites/${encodeURIComponent(productId)}`, null)
      .pipe(map(() => undefined));
  }

  /** DELETE /api/favorites/:id */
  remove(productId: string): Observable<void> {
    return this.http
      .delete(`${API_URL}/favorites/${encodeURIComponent(productId)}`)
      .pipe(map(() => undefined));
  }
}
