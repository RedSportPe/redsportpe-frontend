import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Product } from '../domain/product.model';
import { ProductResource, toProduct } from './product.mapper';

const API_URL = environment.apiUrl;
const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

/** What the admin sends to create or edit a product (SaveProductResource in the API) */
export interface SaveProductRequest {
  productCode: string;
  name: string;
  description: string;
  category: string;
  price: number;
  published: boolean;
  featured: boolean;
  variants: { sku: string; gender: string; size: string; color: string; totalStock: number }[];
  imageUrls: string[];
  /** Color of each photo, same order as imageUrls */
  imageColors: { color: string | null; color2: string | null }[];
}

/** What the API reads in an uploaded photo (null when it could not tell) */
export interface DetectedColors {
  color: string | null;
  color2: string | null;
}

/** Physical stock of one SKU: what is on the shelf, what pending orders hold,
 *  and the version the API uses so two people can't overwrite each other */
export interface StockLevel {
  sku: string;
  onHand: number;
  reserved: number;
  available: number;
  version: number;
}

/** The photos the web shows carry the API's origin; the API stores them as
 *  "/api/media/..." (its own photos) or https links */
export function toStoredImageUrl(url: string): string {
  return url.startsWith(`${API_ORIGIN}/api/media/`) ? url.slice(API_ORIGIN.length) : url;
}

/** The admin's side of the catalog (role admin): every product, photos,
 *  stock, colors and garment types */
@Injectable({ providedIn: 'root' })
export class AdminCatalogRepository {
  private http = inject(HttpClient);

  /** GET /api/admin/products — published or not */
  getProducts(): Observable<Product[]> {
    return this.http
      .get<ProductResource[]>(`${API_URL}/admin/products`)
      .pipe(map(list => list.map(toProduct)));
  }

  /** POST /api/admin/products (new) or PUT /api/admin/products/:id (edit) */
  saveProduct(id: string | null, request: SaveProductRequest): Observable<Product> {
    const body = { ...request, imageUrls: request.imageUrls.map(toStoredImageUrl) };
    const call = id
      ? this.http.put<ProductResource>(`${API_URL}/admin/products/${id}`, body)
      : this.http.post<ProductResource>(`${API_URL}/admin/products`, body);
    return call.pipe(map(toProduct));
  }

  /** PATCH /api/admin/products/:id/publication */
  setPublished(id: string, published: boolean): Observable<unknown> {
    return this.http.patch(`${API_URL}/admin/products/${id}/publication`, { published });
  }

  /** DELETE /api/admin/products/:id — refused (409) while it has active orders */
  deleteProduct(id: string): Observable<unknown> {
    return this.http.delete(`${API_URL}/admin/products/${id}`);
  }

  /** POST /api/admin/media — one photo (max 5 MB); returns the address the web
   *  can show and the garment color the API reads in it */
  uploadImage(file: File): Observable<{ url: string } & DetectedColors> {
    const form = new FormData();
    form.append('file', file);
    return this.http
      .post<{ url: string; color?: string | null; color2?: string | null }>(
        `${API_URL}/admin/media`,
        form
      )
      .pipe(
        map(r => ({
          url: r.url.startsWith('/api/') ? `${API_ORIGIN}${r.url}` : r.url,
          color: r.color ?? null,
          color2: r.color2 ?? null,
        }))
      );
  }

  /** GET /api/admin/media/:name/colors — color of a photo uploaded before the
   *  detection existed; null for photos that are not the API's own */
  detectColors(url: string): Observable<DetectedColors> | null {
    const stored = toStoredImageUrl(url);
    const match = /^\/api\/media\/([0-9a-f-]{36}\.(?:png|jpg|webp))$/.exec(stored);
    if (!match) return null;
    return this.http
      .get<DetectedColors>(`${API_URL}/admin/media/${match[1]}/colors`)
      .pipe(map(r => ({ color: r.color ?? null, color2: r.color2 ?? null })));
  }

  /** GET /api/admin/inventory */
  getStock(): Observable<StockLevel[]> {
    return this.http.get<StockLevel[]>(`${API_URL}/admin/inventory`);
  }

  /** PATCH /api/admin/inventory — all or nothing; refused if someone changed a SKU meanwhile */
  adjustStock(items: { sku: string; onHand: number; version: number }[]): Observable<StockLevel[]> {
    return this.http.patch<StockLevel[]>(`${API_URL}/admin/inventory`, { items });
  }

  /** PUT /api/admin/catalog-metadata/colors/:code (hex = tone of its dot) */
  saveColor(code: string, label: string, hex?: string): Observable<unknown> {
    return this.http.put(`${API_URL}/admin/catalog-metadata/colors/${code}`, hex ? { label, hex } : { label });
  }

  /** PUT /api/admin/catalog-metadata/garment-types/:code */
  saveGarmentType(code: string, label: string): Observable<unknown> {
    return this.http.put(`${API_URL}/admin/catalog-metadata/garment-types/${code}`, { label });
  }
}
