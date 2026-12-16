import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { TwoFactorRepository } from '../infrastructure/two-factor.repository';
import {
  TwoFactorSetup,
  TwoFactorStatus,
  isAppCode,
  isWellFormedTwoFactorCode,
} from '../domain/two-factor.model';

/**
 * "Verificación en dos pasos" in Mi cuenta: turn Google Authenticator on/off
 * and get new backup codes. The sign-in step itself lives in AuthStore.
 */
@Injectable({ providedIn: 'root' })
export class TwoFactorStore {
  private repo = inject(TwoFactorRepository);

  private _status = signal<TwoFactorStatus | null>(null);
  private _setup = signal<TwoFactorSetup | null>(null);
  private _recoveryCodes = signal<string[]>([]);
  private _busy = signal(false);
  private _error = signal<string | null>(null);

  readonly status = this._status.asReadonly();
  /** QR on screen while turning it on */
  readonly setup = this._setup.asReadonly();
  /** Backup codes shown once, right after they're created */
  readonly recoveryCodes = this._recoveryCodes.asReadonly();
  readonly busy = this._busy.asReadonly();
  readonly error = this._error.asReadonly();

  load(): void {
    this._error.set(null);
    this.repo.status().subscribe({
      next: (status) => this._status.set(status),
      error: (err: Error) => this._error.set(err.message),
    });
  }

  /** "Activar": ask the API for a fresh QR */
  startSetup(): void {
    this.run(this.repo.setup(), (setup) => this._setup.set(setup));
  }

  cancelSetup(): void {
    this._setup.set(null);
    this._error.set(null);
  }

  /** First code from the app turns it on; the API answers with the backup codes */
  activate(code: string): void {
    if (!isAppCode(code)) {
      this._error.set('Escribe los 6 números que muestra Google Authenticator.');
      return;
    }
    this.run(this.repo.activate(code), (codes) => {
      this._setup.set(null);
      this._recoveryCodes.set(codes);
      this.load();
    });
  }

  /** Customers and cashiers only (admins must keep it): password + current code */
  disable(password: string, code: string, onDone?: () => void): void {
    if (!password) {
      this._error.set('Escribe tu contraseña.');
      return;
    }
    if (!isWellFormedTwoFactorCode(code)) {
      this._error.set('Escribe el código de Google Authenticator o uno de respaldo.');
      return;
    }
    this.run(this.repo.disable(password, code), () => {
      this._recoveryCodes.set([]);
      this.load();
      onDone?.();
    });
  }

  /** New backup codes (the old ones stop working) */
  regenerateRecoveryCodes(code: string, onDone?: () => void): void {
    if (!isWellFormedTwoFactorCode(code)) {
      this._error.set('Escribe el código de Google Authenticator o uno de respaldo.');
      return;
    }
    this.run(this.repo.regenerateRecoveryCodes(code), (codes) => {
      this._recoveryCodes.set(codes);
      this.load();
      onDone?.();
    });
  }

  /** "Ya los guardé" */
  dismissRecoveryCodes(): void {
    this._recoveryCodes.set([]);
  }

  clearError(): void {
    this._error.set(null);
  }

  private run<T>(request: Observable<T>, onSuccess: (value: T) => void): void {
    if (this._busy()) return;
    this._busy.set(true);
    this._error.set(null);
    request.subscribe({
      next: (value) => {
        this._busy.set(false);
        onSuccess(value);
      },
      error: (err: Error) => {
        this._busy.set(false);
        this._error.set(err.message);
      },
    });
  }
}
