import { Component, inject, computed, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../../application/auth.store';
import { CatalogStore } from '../../../../catalog/application/catalog.store';
import { isStaff } from '../../../domain/user.model';
import { TwoFactorCard } from '../../components/two-factor-card/two-factor-card';

@Component({
  selector: 'app-account-page',
  imports: [DatePipe, RouterLink, TwoFactorCard],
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
  readonly editingName = signal(false);
  readonly newName = signal('');
  readonly nameSaving = signal(false);
  readonly nameError = signal<string | null>(null);

  startEditingName(): void {
    this.newName.set(this.store.currentUser()?.name ?? '');
    this.nameError.set(null);
    this.editingName.set(true);
  }

  onNameInput(event: Event): void {
    this.newName.set((event.target as HTMLInputElement).value);
  }

  saveName(): void {
    if (this.nameSaving()) return;
    this.nameSaving.set(true);
    this.nameError.set(null);
    this.store.rename(this.newName(), error => {
      this.nameSaving.set(false);
      this.nameError.set(error);
      if (!error) this.editingName.set(false);
    });
  }

  // ── Password (email accounts only) ──
  readonly changingPassword = signal(false);
  readonly currentPassword = signal('');
  readonly newPassword = signal('');
  readonly confirmPassword = signal('');
  readonly passwordSaving = signal(false);
  readonly passwordError = signal<string | null>(null);
  readonly passwordChanged = signal(false);

  readonly canChangePassword = computed(
    () =>
      this.currentPassword() !== '' &&
      this.newPassword() !== '' &&
      this.newPassword() === this.confirmPassword() &&
      !this.passwordSaving()
  );

  readonly passwordsDiffer = computed(
    () => this.confirmPassword() !== '' && this.newPassword() !== this.confirmPassword()
  );

  startChangingPassword(): void {
    this.currentPassword.set('');
    this.newPassword.set('');
    this.confirmPassword.set('');
    this.passwordError.set(null);
    this.passwordChanged.set(false);
    this.changingPassword.set(true);
  }

  onPasswordInput(field: 'currentPassword' | 'newPassword' | 'confirmPassword', event: Event): void {
    this[field].set((event.target as HTMLInputElement).value);
    this.passwordError.set(null);
  }

  savePassword(): void {
    if (!this.canChangePassword()) return;
    this.passwordSaving.set(true);
    this.passwordError.set(null);
    this.store.changePassword(this.currentPassword(), this.newPassword(), error => {
      this.passwordSaving.set(false);
      this.passwordError.set(error);
      if (!error) {
        this.changingPassword.set(false);
        this.passwordChanged.set(true);
      }
    });
  }

  cancelPassword(): void {
    this.changingPassword.set(false);
    this.passwordError.set(null);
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
