import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AdminIncident, Incident, IncidentCategory } from '../domain/incident.model';

const API_URL = environment.apiUrl;

/** Reportes de incidentes: el cliente los envía desde su pedido; la administradora los evalúa. */
@Injectable({ providedIn: 'root' })
export class IncidentsRepository {
  private http = inject(HttpClient);

  /** GET /api/orders/incidents — los reportes del cliente */
  mine(): Observable<Incident[]> {
    return this.http.get<Incident[]>(`${API_URL}/orders/incidents`);
  }

  /** POST /api/orders/:id/incidents */
  report(orderId: string, category: IncidentCategory, message: string): Observable<Incident> {
    return this.http.post<Incident>(`${API_URL}/orders/${orderId}/incidents`, { category, message });
  }

  /** POST /api/orders/:id/incidents/:incidentId/reply — responde los datos que faltaban */
  reply(orderId: string, incidentId: string, message: string): Observable<Incident> {
    return this.http.post<Incident>(
      `${API_URL}/orders/${orderId}/incidents/${incidentId}/reply`,
      { message },
    );
  }

  /** GET /api/admin/incidents */
  all(): Observable<AdminIncident[]> {
    return this.http.get<AdminIncident[]>(`${API_URL}/admin/incidents`);
  }

  /** POST /api/admin/incidents/:id/review — faltan datos (con nota) o resuelto */
  review(id: string, status: 'NEEDS_INFO' | 'RESOLVED', note: string | null): Observable<Incident> {
    return this.http.post<Incident>(`${API_URL}/admin/incidents/${id}/review`, { status, note });
  }
}
