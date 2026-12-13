import { Component, inject, computed, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../../application/auth.store';
import { CatalogStore } from '../../../../catalog/application/catalog.store';

@Component({
  selector: 'app-account-page',
  imports: [DatePipe, RouterLink],
  templateUrl: './account-page.html',
  styleUrl: './account-page.scss',
})
export class AccountPage {
  readonly store = inject(AuthStore);
  readonly catalogStore = inject(CatalogStore);

  readonly initial = computed(() =>
    (this.store.currentUser()?.name.charAt(0) ?? '?').toUpperCase()
  );

  // Inline edit state for the delivery-info card
  readonly editing = signal(false);
  readonly phone = signal('');
  readonly address = signal('');
  readonly district = signal('');
  readonly agency = signal('');

  startEditing(): void {
    const info = this.store.currentUser()?.deliveryInfo;
    this.phone.set(info?.phone ?? '');
    this.address.set(info?.address ?? '');
    this.district.set(info?.district ?? '');
    this.agency.set(info?.agency ?? '');
    this.editing.set(true);
  }

  onInput(field: 'phone' | 'address' | 'district' | 'agency', event: Event): void {
    this[field].set((event.target as HTMLInputElement).value);
  }

  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);

  readonly canSave = computed(() => this.phone().trim().length >= 9 && !this.saving());

  saveDeliveryInfo(): void {
    if (!this.canSave()) return;
    this.saving.set(true);
    this.saveError.set(null);
    this.store.saveDeliveryInfo(
      {
        phone: this.phone().trim(),
        address: this.address().trim() || undefined,
        district: this.district().trim() || undefined,
        agency: this.agency().trim() || undefined,
      },
      error => {
        this.saving.set(false);
        this.saveError.set(error);
        if (!error) this.editing.set(false);
      }
    );
  }

  cancelEditing(): void {
    this.saveError.set(null);
    this.editing.set(false);
  }
}
