import { Component, ElementRef, inject, computed, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../../application/auth.store';
import { CatalogStore } from '../../../../catalog/application/catalog.store';
import { isStaff } from '../../../domain/user.model';
import { TwoFactorCard } from '../../components/two-factor-card/two-factor-card';
import { ChangePasswordCard } from '../../components/change-password-card/change-password-card';
import { MAX_NAME_LENGTH, canSaveName } from '../../../domain/account-changes';

@Component({
  selector: 'app-account-page',
  imports: [DatePipe, RouterLink, TwoFactorCard, ChangePasswordCard],
  templateUrl: './account-page.html',
  styleUrl: './account-page.scss',
})
export class AccountPage {
  readonly store = inject(AuthStore);
  readonly catalogStore = inject(CatalogStore);

  readonly initial = computed(() =>
    (this.store.currentUser()?.name.charAt(0) ?? '?').toUpperCase()
  );

  /** Admin and store cashier: no points, delivery data or purchase history */
  readonly staff = computed(() => {
    const user = this.store.currentUser();
    return user ? isStaff(user.role) : false;
  });

  // ── Name (customers and admins; a cashier's name is changed by the admin) ──
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  readonly maxNameLength = MAX_NAME_LENGTH;
  readonly editingName = signal(false);
  readonly newName = signal('');
  readonly nameSaving = signal(false);
  readonly nameError = signal<string | null>(null);
  readonly nameSaved = signal(false);

  readonly canSaveName = computed(
    () => canSaveName(this.store.currentUser()?.name ?? '', this.newName()) && !this.nameSaving()
  );

  startEditingName(): void {
    this.newName.set(this.store.currentUser()?.name ?? '');
    this.nameError.set(null);
    this.nameSaved.set(false);
    this.editingName.set(true);
    // Ready to type: focus the box with the current name selected
    setTimeout(() => this.nameInput()?.nativeElement.select());
  }

  onNameInput(event: Event): void {
    this.newName.set((event.target as HTMLInputElement).value);
    this.nameError.set(null);
  }

  saveName(event?: Event): void {
    event?.preventDefault();
    if (!this.canSaveName()) return;
    this.nameSaving.set(true);
    this.nameError.set(null);
    this.store.rename(this.newName().trim(), error => {
      this.nameSaving.set(false);
      this.nameError.set(error);
      if (!error) {
        this.editingName.set(false);
        this.nameSaved.set(true);
      }
    });
  }

  cancelName(): void {
    this.editingName.set(false);
    this.nameError.set(null);
  }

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
