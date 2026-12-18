import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ShippingFees } from '../domain/shipping-fees';

/** GET /api/shipping/fees — costo de envío por método (público) */
@Injectable({ providedIn: 'root' })
export class ShippingFeesRepository {
  private http = inject(HttpClient);

  fees(): Observable<ShippingFees> {
    return this.http.get<ShippingFees>(`${environment.apiUrl}/shipping/fees`);
  }
}
