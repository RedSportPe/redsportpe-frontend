import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AccountDeletionRepository } from '../infrastructure/account-deletion.repository';
import {
  AccountDeletionCheck,
  AccountDeletionForm,
  canSubmitDeletion,
  toDeletionRequest,
} from '../domain/account-deletion.model';
import { AuthStore } from './auth.store';

/**
 * "Borrar cuenta" in Mi cuenta → Otros (customers only).
 * The API keeps the orders (the store still finishes the ones in progress);
 * here we only ask, confirm and close the session.
 */
@Injectable({ providedIn: 'root' })
export class AccountDeletionStore {
  private repo = inject(AccountDeletionRepository);
  private auth = inject(AuthStore);
  private router = inject(Router);

  private _check = signal<AccountDeletionCheck | null>(null);
  private _busy = signal(false);
  private _error = signal<string | null>(null);

  /** What to ask before deleting (null while it loads) */
  readonly check = this._check.asReadonly();
  readonly busy = this._busy.asReadonly();
  readonly error = this._error.asReadonly();

  load(): void {
    this._check.set(null);
    this._error.set(null);
    this.repo.check().subscribe({
      next: (check) => this._check.set(check),
      error: (err: Error) => this._error.set(err.message),
    });
  }

  clearError(): void {
    this._error.set(null);
  }

  /** Deletes the account; on success the session ends and the customer goes home. */
  delete(form: AccountDeletionForm): void {
    const check = this._check();
    if (!check || this._busy() || !canSubmitDeletion(check, form)) return;
    this._busy.set(true);
    this._error.set(null);
    this.repo.delete(toDeletionRequest(check, form)).subscribe({
      next: () => {
        this._busy.set(false);
        this._check.set(null);
        this.auth.logout();
        void this.router.navigateByUrl('/');
      },
      error: (err: Error) => {
        this._busy.set(false);
        this._error.set(err.message);
      },
    });
  }
}
