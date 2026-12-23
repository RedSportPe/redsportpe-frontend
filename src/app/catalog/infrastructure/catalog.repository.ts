import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Product } from '../domain/product.model';
import { ProductResource, toProduct } from './product.mapper';

const API_URL = environment.apiUrl;

@Injectable({ providedIn: 'root' })
export class CatalogRepository {
  private http = inject(HttpClient);

  /** GET /api/products — only published products, with live stock */
  getPublishedProducts(): Observable<Product[]> {
    return this.http
      .get<ProductResource[]>(`${API_URL}/products`)
      .pipe(map(list => list.map(toProduct)));
  }

  /** GET /api/operator/products — the caja's list: published AND hidden (not deleted) */
  getRegisterProducts(): Observable<Product[]> {
    return this.http
      .get<ProductResource[]>(`${API_URL}/operator/products`)
      .pipe(map(list => list.map(toProduct)));
  }

  /** GET /api/products/:id — undefined when the product doesn't exist
   *  (the API answers 400 for a malformed id and 404 for an unknown one) */
  getProductById(id: string): Observable<Product | undefined> {
    return this.http
      .get<ProductResource>(`${API_URL}/products/${encodeURIComponent(id)}`)
      .pipe(
        map(toProduct),
        catchError((error: HttpErrorResponse) =>
          error.status === 400 || error.status === 404
            ? of(undefined)
            : throwError(() => error)
        )
      );
  }
}
