import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AdminIncidentsStore } from '../../../application/admin-incidents.store';
import {
  AdminIncident,
  INCIDENT_STATUS_LABELS,
  IncidentStatus,
  incidentCategoryLabel,
} from '../../../domain/incident.model';

type Filter = IncidentStatus | 'ALL';

/**
 * Reportes de los clientes ("Reportar incidente" en Mis pedidos). La
 * administradora los evalúa: si faltan datos, escribe qué falta y el cliente
 * responde desde su pedido; si no, lo marca resuelto.
 */
@Component({
  selector: 'app-admin-incidents-page',
  imports: [DatePipe, CurrencyPipe, RouterLink],
  templateUrl: './admin-incidents-page.html',
  styleUrl: './admin-incidents-page.scss',
})
export class AdminIncidentsPage implements OnInit {
  readonly store = inject(AdminIncidentsStore);
  readonly statusLabels = INCIDENT_STATUS_LABELS;
  readonly categoryLabel = incidentCategoryLabel;
  readonly filters: { value: Filter; label: string }[] = [
    { value: 'OPEN', label: 'Por revisar' },
    { value: 'NEEDS_INFO', label: 'Faltan datos' },
    { value: 'RESOLVED', label: 'Resueltos' },
    { value: 'ALL', label: 'Todos' },
  ];

  readonly filter = signal<Filter>('OPEN');
  readonly notes = signal<Partial<Record<string, string>>>({});
  readonly busyId = signal<string | null>(null);
  readonly error = signal<{ id: string; message: string } | null>(null);

  ngOnInit(): void {
    this.store.load();
  }

  count(value: Filter): number {
    return value === 'ALL' ? this.store.incidents().length : this.store.counts()[value];
  }

  onNote(id: string, event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.notes.update(all => ({ ...all, [id]: value }));
  }

  review(incident: AdminIncident, status: 'NEEDS_INFO' | 'RESOLVED'): void {
    if (this.busyId()) return;
    this.busyId.set(incident.id);
    this.error.set(null);
    this.store.review(incident.id, status, this.notes()[incident.id] ?? '', error => {
      this.busyId.set(null);
      if (error) this.error.set({ id: incident.id, message: error });
      else this.notes.update(all => ({ ...all, [incident.id]: '' }));
    });
  }
}
