import { Component, ElementRef, inject, computed, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../../application/auth.store';
import { CatalogStore } from '../../../../catalog/application/catalog.store';
import { isStaff } from '../../../domain/user.model';
import { TwoFactorCard } from '../../components/two-factor-card/two-factor-card';
import { ChangePasswordCard } from '../../components/change-password-card/change-password-card';
import { MAX_NAME_LENGTH, canSaveName } from '../../../domain/account-changes';
import { DELIVERY_METHOD_LABEL, placeOf } from '../../../domain/delivery-info.model';
import { PointsHistory } from '../../../../loyalty/presentation/components/points-history/points-history';

@Component({
  selector: 'app-account-page',
  imports: [DatePipe, RouterLink, TwoFactorCard, ChangePasswordCard, PointsHistory],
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

  // Datos de entrega: se editan en /cuenta/datos-entrega
  readonly methodLabel = DELIVERY_METHOD_LABEL;
  readonly place = placeOf;
}
