import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, switchMap } from 'rxjs';
import { AgentsStore } from '../../../application/agents.store';
import { CommercialAgent } from '../../../domain/commercial-agent.model';
import { messageFrom } from '../../../infrastructure/auth.repository';
import { UnsavedChangesAware } from '../../../../layout/unsaved-changes.guard';
import { confirmDeleteStore } from '../../../../core/delete-confirmations';
import { vibrateOnSave } from '../../../../core/haptics';
import { AdminCatalogRepository, toStoredImageUrl } from '../../../../catalog/infrastructure/admin-catalog.repository';
import { mediaUrl } from '../../../../catalog/infrastructure/product.mapper';

/** "Agentes Comerciales": the admin's registry of physical stores, now backed
 *  by the real /api/stores backend. */
@Component({
  selector: 'app-admin-agents-page',
  imports: [RouterLink],
  templateUrl: './admin-agents-page.html',
  styleUrl: './admin-agents-page.scss',
})
export class AdminAgentsPage implements UnsavedChangesAware, OnInit {
  readonly store = inject(AgentsStore);
  private media = inject(AdminCatalogRepository);

  readonly blocked = signal(false);
  readonly saving = signal(false);

  // Form state
  readonly editingId = signal<string | null>(null);
  readonly name = signal('');
  readonly managerName = signal('');
  readonly address = signal('');
  readonly district = signal('');
  readonly province = signal('');
  readonly department = signal('');
  readonly phone = signal('');
  readonly operatorEmail = signal('');
  readonly operatorPassword = signal('');
  readonly accountError = signal<string | null>(null);
  /** Yape/Plin QR for the register, as the API stores it ("/api/media/..." or https) */
  readonly paymentQrImageUrl = signal('');
  readonly paymentRecipient = signal('');
  readonly qrUploading = signal(false);
  /** The QR photo with the API's address in front, for the preview */
  readonly qrPreview = computed(() => (this.paymentQrImageUrl() ? mediaUrl(this.paymentQrImageUrl()) : ''));

  readonly isEditing = computed(() => this.editingId() !== null);

  ngOnInit(): void {
    this.store.load();   // fetch stores from the backend on open
  }

  readonly formDirty = computed(() => {
    const id = this.editingId();
    if (id === null) {
      return (
        this.name().trim() !== '' ||
        this.managerName().trim() !== '' ||
        this.address().trim() !== '' ||
        this.district().trim() !== '' ||
        this.province().trim() !== '' ||
        this.department().trim() !== '' ||
        this.phone().trim() !== '' ||
        this.operatorEmail().trim() !== '' ||
        this.operatorPassword() !== '' ||
        this.paymentQrImageUrl() !== '' ||
        this.paymentRecipient().trim() !== ''
      );
    }
    const agent = this.store.byId(id);
    if (!agent) return false;
    return (
      this.name().trim() !== agent.name ||
      this.managerName().trim() !== agent.managerName ||
      this.address().trim() !== agent.address ||
      this.district().trim() !== agent.district ||
      this.province().trim() !== agent.province ||
      this.department().trim() !== agent.department ||
      this.phone().trim() !== (agent.phone ?? '') ||
      this.operatorEmail().trim().toLowerCase() !== (agent.operatorEmail ?? '') ||
      this.operatorPassword() !== '' ||
      this.paymentQrImageUrl() !== (agent.paymentQrImageUrl ?? '') ||
      this.paymentRecipient().trim() !== (agent.paymentRecipient ?? '')
    );
  });

  /** Creating a tienda REQUIRES its cashier login (email + password) */
  readonly canSave = computed(() => {
    if (this.qrUploading()) return false;
    const base = this.managerName().trim() !== '' && this.address().trim() !== '';
    if (this.editingId() !== null && this.name().trim() === '') return false;
    if (this.editingId() === null) {
      return base && this.operatorEmail().trim() !== '' && this.operatorPassword() !== '';
    }
    return base;
  });

  hasUnsavedChanges(): boolean {
    return this.formDirty();
  }

  notifyBlockedNavigation(): void {
    if (this.blocked()) return;
    this.blocked.set(true);
    setTimeout(() => this.blocked.set(false), 1200);
  }

  onInput(
    field: 'name' | 'managerName' | 'address' | 'district' | 'province' | 'department' | 'phone' | 'operatorEmail' | 'operatorPassword' | 'paymentRecipient',
    event: Event
  ): void {
    this[field].set((event.target as HTMLInputElement).value);
    this.accountError.set(null);
  }

  /** Upload the QR photo (same upload as product photos) and keep its address */
  onQrFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.accountError.set('El QR debe ser una imagen (foto o captura).');
      return;
    }
    this.accountError.set(null);
    this.qrUploading.set(true);
    this.media.uploadImage(file).subscribe({
      next: ({ url }) => {
        this.qrUploading.set(false);
        this.paymentQrImageUrl.set(toStoredImageUrl(url));
      },
      error: (err: HttpErrorResponse) => {
        this.qrUploading.set(false);
        this.accountError.set(messageFrom(err, 'No se pudo subir el QR.'));
      },
    });
  }

  removeQr(): void {
    this.paymentQrImageUrl.set('');
  }

  startEdit(agent: CommercialAgent): void {
    this.editingId.set(agent.id);
    this.name.set(agent.name);
    this.managerName.set(agent.managerName);
    this.address.set(agent.address);
    this.district.set(agent.district);
    this.province.set(agent.province);
    this.department.set(agent.department);
    this.phone.set(agent.phone ?? '');
    this.operatorEmail.set(agent.operatorEmail ?? '');
    this.operatorPassword.set('');
    this.paymentQrImageUrl.set(agent.paymentQrImageUrl ?? '');
    this.paymentRecipient.set(agent.paymentRecipient ?? '');
    this.accountError.set(null);
  }

  save(): void {
    vibrateOnSave();
    if (!this.canSave() || this.saving()) return;
    this.accountError.set(null);
    this.saving.set(true);

    const id = this.editingId();

    if (id === null) {
      // New store: one backend call creates store + operator + link
      this.store.createStore({
        name: this.name().trim(),
        address: this.address().trim(),
        managerName: this.managerName().trim(),
        district: this.district().trim(),
        province: this.province().trim(),
        department: this.department().trim(),
        phone: this.phone().trim(),
        paymentQrImageUrl: this.paymentQrImageUrl() || undefined,
        paymentRecipient: this.paymentRecipient().trim() || undefined,
        operatorEmail: this.operatorEmail().trim().toLowerCase(),
        operatorPassword: this.operatorPassword(),
      }).subscribe({
        next: () => { this.saving.set(false); this.clearForm(); },
        error: (err: HttpErrorResponse) => {
          this.saving.set(false);
          this.accountError.set(messageFrom(err, 'No se pudo crear la tienda.'));
        },
      });
    } else {
      // Editing: first the store details, then the cashier login only if it changed
      const agent = this.store.byId(id);
      const email = this.operatorEmail().trim().toLowerCase();
      const managerName = this.managerName().trim();
      const loginChanges = {
        name: managerName !== agent?.managerName ? managerName : undefined,
        email: email && email !== (agent?.operatorEmail ?? '') ? email : undefined,
        password: this.operatorPassword() || undefined,
      };
      const loginChanged = Object.values(loginChanges).some(value => value !== undefined);

      this.store.updateStore(id, {
        name: this.name().trim(),
        address: this.address().trim(),
        managerName,
        district: this.district().trim(),
        province: this.province().trim(),
        department: this.department().trim(),
        phone: this.phone().trim(),
        paymentQrImageUrl: this.paymentQrImageUrl(),
        paymentRecipient: this.paymentRecipient().trim(),
      }).pipe(
        switchMap(updated => (loginChanged ? this.store.updateOperator(id, loginChanges) : of(updated)))
      ).subscribe({
        next: () => { this.saving.set(false); this.clearForm(); },
        error: (err: HttpErrorResponse) => {
          this.saving.set(false);
          this.accountError.set(messageFrom(err, 'No se pudieron guardar los cambios de la tienda.'));
        },
      });
    }
  }

  /** Soft-delete the store */
  deleteStore(agent: CommercialAgent): void {
    if (this.saving()) return;
    if (!confirm(confirmDeleteStore(agent.name, agent.storeCode))) return;
    this.saving.set(true);
    this.store.deleteStore(agent.id).subscribe({
      next: () => this.saving.set(false),
      error: () => this.saving.set(false),
    });
  }

  clearForm(): void {
    this.editingId.set(null);
    this.name.set('');
    this.managerName.set('');
    this.address.set('');
    this.district.set('');
    this.province.set('');
    this.department.set('');
    this.phone.set('');
    this.operatorEmail.set('');
    this.operatorPassword.set('');
    this.paymentQrImageUrl.set('');
    this.paymentRecipient.set('');
    this.accountError.set(null);
  }
}
