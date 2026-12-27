import { Injectable, computed, inject, signal } from '@angular/core';
import { AdminComplaint, ComplaintStatus } from '../domain/complaint.model';
import { ComplaintsRepository } from '../infrastructure/complaints.repository';
import { messageFrom } from '../../identity/infrastructure/auth.repository';

type Done = (error: string | null, updated?: AdminComplaint) => void;

/** Hojas del Libro de Reclamaciones para la administradora (/admin/reclamaciones). */
@Injectable({ providedIn: 'root' })
export class AdminComplaintsStore {
  private repository = inject(ComplaintsRepository);

  private _sheets = signal<AdminComplaint[]>([]);
  private _loading = signal(false);
  private _error = signal<string | null>(null);

  readonly sheets = this._sheets.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly openCount = computed(() => this._sheets().filter(s => s.status === 'OPEN').length);

  load(): void {
    this._loading.set(true);
    this._error.set(null);
    this.repository.all().subscribe({
      next: list => {
        this._sheets.set(list);
        this._loading.set(false);
      },
      error: err => {
        this._error.set(messageFrom(err, 'No se pudieron cargar las hojas del libro.'));
        this._loading.set(false);
      },
    });
  }

  filtered(status: ComplaintStatus | 'ALL'): AdminComplaint[] {
    const list = this._sheets();
    return status === 'ALL' ? list : list.filter(s => s.status === status);
  }

  answer(id: string, response: string, done: Done): void {
    const text = response.trim();
    if (text.length < 10) return done('Escribe la respuesta para el consumidor (al menos 10 caracteres).');
    this.repository.answer(id, text).subscribe({
      next: updated => {
        this._sheets.update(list => list.map(s => (s.id === updated.id ? updated : s)));
        done(null, updated);
      },
      error: err => done(messageFrom(err, 'No se pudo guardar la respuesta.')),
    });
  }
}
