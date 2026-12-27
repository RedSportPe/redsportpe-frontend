import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AdminComplaint,
  ComplaintProvider,
  ComplaintReceipt,
  ComplaintSheetForm,
  toComplaintRequest,
} from '../domain/complaint.model';

const API_URL = environment.apiUrl;

/** Libro de Reclamaciones: cualquiera llena su hoja; la administradora la responde. */
@Injectable({ providedIn: 'root' })
export class ComplaintsRepository {
  private http = inject(HttpClient);

  /** GET /api/complaint-book/provider — razón social, RUC y domicilio para la cabecera */
  provider(): Observable<ComplaintProvider> {
    return this.http.get<ComplaintProvider>(`${API_URL}/complaint-book/provider`);
  }

  /** POST /api/complaint-book — sin sesión */
  file(form: ComplaintSheetForm): Observable<ComplaintReceipt> {
    return this.http.post<ComplaintReceipt>(`${API_URL}/complaint-book`, toComplaintRequest(form));
  }

  /** GET /api/admin/complaints */
  all(): Observable<AdminComplaint[]> {
    return this.http.get<AdminComplaint[]>(`${API_URL}/admin/complaints`);
  }

  /** POST /api/admin/complaints/:id/answer — la respuesta se envía al correo del consumidor */
  answer(id: string, response: string): Observable<AdminComplaint> {
    return this.http.post<AdminComplaint>(`${API_URL}/admin/complaints/${id}/answer`, { response });
  }
}
