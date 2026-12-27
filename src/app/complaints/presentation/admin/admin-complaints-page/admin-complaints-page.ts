import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { AdminComplaintsStore } from '../../../application/admin-complaints.store';
import {
  AdminComplaint,
  COMPLAINT_STATUS_LABELS,
  ComplaintStatus,
  dueLabel,
  formatDueDate,
} from '../../../domain/complaint.model';

type Filter = ComplaintStatus | 'ALL';

/**
 * Hojas del Libro de Reclamaciones (/admin/reclamaciones). Sin responder
 * primero, la que vence antes arriba. La respuesta se envía al correo del
 * consumidor; el plazo legal es de 15 días hábiles. Las horas se muestran
 * siempre en hora de Lima (-0500, sin horario de verano), aunque el
 * navegador esté en otra zona: la fecha de la hoja cuenta para el plazo.
 */
@Component({
  selector: 'app-admin-complaints-page',
  imports: [DatePipe, CurrencyPipe],
  templateUrl: './admin-complaints-page.html',
  styleUrl: './admin-complaints-page.scss',
})
export class AdminComplaintsPage implements OnInit {
  readonly store = inject(AdminComplaintsStore);
  readonly statusLabels = COMPLAINT_STATUS_LABELS;
  readonly dueLabel = dueLabel;
  readonly formatDueDate = formatDueDate;
  readonly filters: { value: Filter; label: string }[] = [
    { value: 'OPEN', label: 'Por responder' },
    { value: 'ANSWERED', label: 'Respondidas' },
    { value: 'ALL', label: 'Todas' },
  ];

  readonly filter = signal<Filter>('OPEN');
  readonly drafts = signal<Partial<Record<string, string>>>({});
  readonly busyId = signal<string | null>(null);
  readonly error = signal<{ id: string; message: string } | null>(null);
  readonly notice = signal<{ id: string; message: string } | null>(null);

  ngOnInit(): void {
    this.store.load();
  }

  count(value: Filter): number {
    return this.store.filtered(value).length;
  }

  urgency(sheet: AdminComplaint): string {
    if (sheet.status !== 'OPEN' || sheet.businessDaysLeft === null) return 'answered';
    if (sheet.businessDaysLeft < 0) return 'late';
    return sheet.businessDaysLeft <= 3 ? 'soon' : 'open';
  }

  onDraft(id: string, event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.drafts.update(all => ({ ...all, [id]: value }));
  }

  answer(sheet: AdminComplaint): void {
    if (this.busyId()) return;
    this.busyId.set(sheet.id);
    this.error.set(null);
    this.notice.set(null);
    this.store.answer(sheet.id, this.drafts()[sheet.id] ?? '', (error, updated) => {
      this.busyId.set(null);
      if (error) return this.error.set({ id: sheet.id, message: error });
      this.drafts.update(all => ({ ...all, [sheet.id]: '' }));
      this.notice.set({
        id: sheet.id,
        message: updated?.emailed
          ? `${sheet.code}: respuesta enviada a ${sheet.email}. La hoja pasó a Respondidas.`
          : `${sheet.code}: respuesta guardada, pero el correo no salió. Escríbele a ${sheet.email} desde tu buzón.`,
      });
    });
  }
}
