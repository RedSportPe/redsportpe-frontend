import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

const API_URL = environment.apiUrl;

export interface CodeLabel {
  code: string;
  label: string;
}

/** The color and garment-type tables the admin keeps (public to read) */
@Injectable({ providedIn: 'root' })
export class CatalogMetadataRepository {
  private http = inject(HttpClient);

  /** GET /api/catalog-metadata/colors */
  getColors(): Observable<CodeLabel[]> {
    return this.http
      .get<CodeLabel[]>(`${API_URL}/catalog-metadata/colors`)
      .pipe(map(list => list.map(({ code, label }) => ({ code, label }))));
  }

  /** GET /api/catalog-metadata/garment-types */
  getGarmentTypes(): Observable<CodeLabel[]> {
    return this.http
      .get<CodeLabel[]>(`${API_URL}/catalog-metadata/garment-types`)
      .pipe(map(list => list.map(({ code, label }) => ({ code, label }))));
  }
}
