import { Injectable, computed, inject, signal } from '@angular/core';
import { AdminIncident, IncidentStatus, countByStatus } from '../domain/incident.model';
import { IncidentsRepository } from '../infrastructure/incidents.repository';
import { messageFrom } from '../../identity/infrastructure/auth.repository';

type Done = (error: string | null) => void;

/** Lista de reportes de los clientes para la administradora (/admin/incidentes). */
@Injectable({ providedIn: 'root' })
export class AdminIncidentsStore {
  private repository = inject(IncidentsRepository);

  private _incidents = signal<AdminIncident[]>([]);
  private _loading = signal(false);
  private _error = signal<string | null>(null);

  readonly incidents = this._incidents.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly counts = computed(() => countByStatus(this._incidents()));

  load(): void {
    this._loading.set(true);
    this._error.set(null);
    this.repository.all().subscribe({
      next: list => {
        this._incidents.set(list);
        this._loading.set(false);
      },
      error: err => {
        this._error.set(messageFrom(err, 'No se pudieron cargar los reportes.'));
        this._loading.set(false);
      },
    });
  }

  filtered(status: IncidentStatus | 'ALL'): AdminIncident[] {
    const list = this._incidents();
    return status === 'ALL' ? list : list.filter(i => i.status === status);
  }

  review(id: string, status: 'NEEDS_INFO' | 'RESOLVED', note: string, done: Done): void {
    const text = note.trim();
    if (status === 'NEEDS_INFO' && text.length < 5) return done('Escribe qué datos le faltan al cliente.');
    this.repository.review(id, status, text || null).subscribe({
      next: updated => {
        this._incidents.update(list =>
          list.map(i => (i.id === updated.id ? { ...i, ...updated } : i)),
        );
        done(null);
      },
      error: err => done(messageFrom(err, 'No se pudo guardar.')),
    });
  }
}
