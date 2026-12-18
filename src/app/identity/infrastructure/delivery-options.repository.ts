import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AgencyLookup, DepartmentOption } from '../domain/peru-location.model';

/** Datos públicos para "Datos de entrega": ubigeo del Perú y agencias Shalom. */
@Injectable({ providedIn: 'root' })
export class DeliveryOptionsRepository {
  private http = inject(HttpClient);
  private locations$?: Observable<DepartmentOption[]>;

  /** GET /api/shipping/locations (se pide una vez por sesión). */
  locations(): Observable<DepartmentOption[]> {
    this.locations$ ??= this.http
      .get<DepartmentOption[]>(`${environment.apiUrl}/shipping/locations`)
      .pipe(shareReplay(1));
    return this.locations$;
  }

  /** GET /api/shipping/shalom-agencies?ubigeo= */
  agencies(ubigeo: string): Observable<AgencyLookup> {
    return this.http.get<AgencyLookup>(`${environment.apiUrl}/shipping/shalom-agencies`, {
      params: { ubigeo },
    });
  }
}
