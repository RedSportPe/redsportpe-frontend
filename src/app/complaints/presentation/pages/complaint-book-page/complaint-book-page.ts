import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ComplaintsRepository } from '../../../infrastructure/complaints.repository';
import { messageFrom } from '../../../../identity/infrastructure/auth.repository';
import { COMPANY } from '../../../../core/company-info';
import { AuthStore } from '../../../../identity/application/auth.store';
import {
  ANSWER_BUSINESS_DAYS,
  COMPLAINT_KINDS,
  ComplaintProvider,
  ComplaintReceipt,
  ComplaintSheetForm,
  DOCUMENT_TYPES,
  complaintFormErrors,
  emptyComplaintForm,
  formatDueDate,
  withAccountEmail,
} from '../../../domain/complaint.model';

type TextField = {
  [K in keyof ComplaintSheetForm]: ComplaintSheetForm[K] extends string ? K : never;
}[keyof ComplaintSheetForm];

/**
 * Libro de Reclamaciones virtual (/libro-de-reclamaciones). Cualquier
 * consumidor llena su hoja, con o sin cuenta; recibe el número y la
 * constancia en su correo, y la tienda responde en 15 días hábiles.
 */
@Component({
  selector: 'app-complaint-book-page',
  imports: [RouterLink],
  templateUrl: './complaint-book-page.html',
  styleUrl: './complaint-book-page.scss',
})
export class ComplaintBookPage implements OnInit {
  private repository = inject(ComplaintsRepository);
  private auth = inject(AuthStore);

  readonly kinds = COMPLAINT_KINDS;
  readonly documentTypes = DOCUMENT_TYPES;
  readonly answerDays = ANSWER_BUSINESS_DAYS;
  readonly formatDueDate = formatDueDate;
  readonly today = new Date();

  /** Razón social y RUC del código; el domicilio llega del API. */
  readonly provider = signal<ComplaintProvider>({
    legalName: COMPANY.razonSocial,
    ruc: COMPANY.ruc,
    fiscalAddress: '',
    website: COMPANY.web,
  });

  readonly form = signal<ComplaintSheetForm>(emptyComplaintForm());
  readonly triedToSend = signal(false);
  readonly sending = signal(false);
  readonly error = signal<string | null>(null);
  readonly receipt = signal<ComplaintReceipt | null>(null);

  readonly errors = computed(() => complaintFormErrors(this.form()));
  readonly canSend = computed(() => Object.keys(this.errors()).length === 0);

  constructor() {
    // Con sesión (también si inicia sesión estando aquí), trae el correo de la cuenta.
    effect(() => {
      const email = this.auth.currentUser()?.email;
      if (email) this.form.update(f => withAccountEmail(f, email));
    });
  }

  ngOnInit(): void {
    this.repository.provider().subscribe({
      next: p => this.provider.set(p),
      error: () => {
        /* la cabecera se queda con la razón social y el RUC del código */
      },
    });
  }

  show(field: keyof ComplaintSheetForm): string | null {
    return this.triedToSend() ? (this.errors()[field] ?? null) : null;
  }

  text(field: TextField, event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
    this.form.update(f => ({ ...f, [field]: value }));
  }

  set<K extends keyof ComplaintSheetForm>(field: K, value: ComplaintSheetForm[K]): void {
    this.form.update(f => ({ ...f, [field]: value }));
  }

  check(field: 'isMinor' | 'accepted', event: Event): void {
    this.set(field, (event.target as HTMLInputElement).checked);
  }

  send(): void {
    this.triedToSend.set(true);
    this.error.set(null);
    if (!this.canSend() || this.sending()) return;
    this.sending.set(true);
    this.repository.file(this.form()).subscribe({
      next: receipt => {
        this.sending.set(false);
        this.receipt.set(receipt);
        window.scrollTo({ top: 0 });
      },
      error: err => {
        this.sending.set(false);
        this.error.set(messageFrom(err, 'No se pudo registrar tu hoja. Inténtalo de nuevo.'));
      },
    });
  }

  another(): void {
    this.receipt.set(null);
    this.triedToSend.set(false);
    this.form.set(withAccountEmail(emptyComplaintForm(), this.auth.currentUser()?.email));
  }
}
