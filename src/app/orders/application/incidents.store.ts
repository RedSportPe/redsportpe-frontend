import { Injectable, computed, inject, signal } from '@angular/core';
import { Incident, IncidentCategory, incidentMessageError } from '../domain/incident.model';
import { IncidentsRepository } from '../infrastructure/incidents.repository';
import { messageFrom } from '../../identity/infrastructure/auth.repository';

type Done = (error: string | null) => void;

/** Reportes del cliente sobre sus pedidos web (Mis pedidos → Reportar incidente). */
@Injectable({ providedIn: 'root' })
export class IncidentsStore {
  private repository = inject(IncidentsRepository);

  private _incidents = signal<Incident[]>([]);
  readonly incidents = this._incidents.asReadonly();

  /** Reportes agrupados por pedido, el más reciente primero */
  readonly byOrder = computed(() => {
    const map = new Map<string, Incident[]>();
    for (const i of this._incidents()) map.set(i.orderId, [...(map.get(i.orderId) ?? []), i]);
    return map;
  });

  load(): void {
    this.repository.mine().subscribe({
      next: list => this._incidents.set(list),
      error: () => {},
    });
  }

  forOrder(orderId: string): Incident[] {
    return this.byOrder().get(orderId) ?? [];
  }

  report(orderId: string, category: IncidentCategory, message: string, done: Done): void {
    const invalid = incidentMessageError(message);
    if (invalid) return done(invalid);
    this.repository.report(orderId, category, message.trim()).subscribe({
      next: incident => {
        this._incidents.update(list => [incident, ...list]);
        done(null);
      },
      error: err => done(messageFrom(err, 'No se pudo enviar tu reporte.')),
    });
  }

  reply(incident: Incident, message: string, done: Done): void {
    const invalid = incidentMessageError(message);
    if (invalid) return done(invalid);
    this.repository.reply(incident.orderId, incident.id, message.trim()).subscribe({
      next: updated => {
        this._incidents.update(list => list.map(i => (i.id === updated.id ? updated : i)));
        done(null);
      },
      error: err => done(messageFrom(err, 'No se pudo enviar tu respuesta.')),
    });
  }
}
