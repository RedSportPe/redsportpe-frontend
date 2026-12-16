import { Injectable, inject, signal, computed, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthRepository } from '../infrastructure/auth.repository';
import { User, panelHomeFor } from '../domain/user.model';
import {
  isValidEmail,
  isValidPassword,
  MIN_PASSWORD_LENGTH,
} from '../domain/credentials-rules';
import { DeliveryInfo } from '../domain/delivery-info.model';

/** 'forgot' = "¿Olvidaste tu contraseña?": ask for the email link */
export type AuthMode = 'login' | 'register' | 'forgot';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private repository = inject(AuthRepository);
  private router = inject(Router);

  // Private state — the session lives in sessionStorage (survives a reload,
  // ends when the tab closes); the API is the real authority.
  private _currentUser = signal<User | null>(this.repository.savedUser);
  private _modalOpen = signal(false);
  private _mode = signal<AuthMode>('login');
  private _loading = signal(false);
  private _error = signal<string | null>(null);
  /** Neutral confirmation shown in the modal (e.g. "te enviamos un enlace") */
  private _notice = signal<string | null>(null);

  // Public read-only state
  readonly currentUser = this._currentUser.asReadonly();
  readonly modalOpen = this._modalOpen.asReadonly();
  readonly mode = this._mode.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly notice = this._notice.asReadonly();
  readonly isAuthenticated = computed(() => this._currentUser() !== null);

  constructor() {
    // A reload keeps the session: refresh points, store and delivery data from the API
    const saved = this._currentUser();
    if (saved) {
      this.repository.refresh(saved).subscribe({
        next: user => this._currentUser.set(user),
        error: () => {}, // a 401 already closed the session; offline keeps the saved copy
      });
    }
    // The API rejected the token (expired): close the session everywhere
    this.repository.sessionExpired$
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this._currentUser.set(null));
  }

  /** Command: open the overlay in 'login' or 'register' mode (any page can call this) */
  openModal(mode: AuthMode): void {
    this._mode.set(mode);
    this._error.set(null);
    this._notice.set(null);
    this._modalOpen.set(true);
  }

  closeModal(): void {
    this._modalOpen.set(false);
    this._error.set(null);
  }

  switchMode(mode: AuthMode): void {
    this._mode.set(mode);
    this._error.set(null);
    this._notice.set(null);
  }

  /** "¿Olvidaste tu contraseña?": the API emails a one-time link (30 min).
   *  Same answer whether or not the account exists, so nobody can probe emails. */
  requestPasswordReset(email: string): void {
    if (!isValidEmail(email)) {
      this._error.set('Ingresa un correo válido.');
      return;
    }
    if (this._loading()) return;
    this._loading.set(true);
    this._error.set(null);
    this._notice.set(null);
    this.repository.forgotPassword(email).subscribe({
      next: () => {
        this._loading.set(false);
        this._notice.set(
          'Si hay una cuenta con ese correo, te llegó un enlace para crear una nueva contraseña. ' +
            'Vence en 30 minutos. Revisa también la carpeta de spam.'
        );
      },
      error: (err: Error) => {
        this._loading.set(false);
        this._error.set(err.message);
      },
    });
  }

  /** From the email link: set the new password (then the person signs in) */
  resetPassword(token: string, password: string, onDone?: (error: string | null) => void): void {
    if (!isValidPassword(password)) {
      onDone?.(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    this.repository.resetPassword(token, password).subscribe({
      next: () => onDone?.(null),
      error: (err: Error) => onDone?.(err.message),
    });
  }

  login(email: string, password: string): void {
    if (!isValidEmail(email)) {
      this._error.set('Ingresa un correo válido.');
      return;
    }
    this.authenticate(this.repository.login(email, password));
  }

  register(name: string, email: string, password: string): void {
    if (!name.trim()) {
      this._error.set('Ingresa tu nombre.');
      return;
    }
    if (!isValidEmail(email)) {
      this._error.set('Ingresa un correo válido.');
      return;
    }
    if (!isValidPassword(password)) {
      this._error.set(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    this.authenticate(this.repository.register(name, email, password));
  }

  /** The Google button hands us its credential (an ID token) */
  loginWithGoogle(credential: string): void {
    this.authenticate(this.repository.loginWithGoogle(credential));
  }

  /** Shows an error inside the modal (e.g. the Google button failed to load) */
  showError(message: string): void {
    this._error.set(message);
  }

  logout(): void {
    this.repository.clearSession();
    this._currentUser.set(null);
    // Leaving from a panel: its guard only runs on entry, so go back to the store
    const url = this.router.url;
    if (url.startsWith('/admin') || url.startsWith('/operador')) {
      void this.router.navigateByUrl('/');
    }
  }

  /** Command: change your own name (customers and admins; a cashier's name is
   *  the store manager's and the admin changes it in Agentes Comerciales) */
  rename(name: string, onDone?: (error: string | null) => void): void {
    if (!name.trim()) {
      onDone?.('Ingresa tu nombre.');
      return;
    }
    this.repository.rename(name).subscribe({
      next: saved => {
        const user = this._currentUser();
        if (user) {
          const updated = { ...user, name: saved };
          this.repository.saveUser(updated);
          this._currentUser.set(updated);
        }
        onDone?.(null);
      },
      error: (err: Error) => onDone?.(err.message),
    });
  }

  /** Command: change your own password (email accounts only) */
  changePassword(
    currentPassword: string,
    newPassword: string,
    onDone?: (error: string | null) => void
  ): void {
    if (!isValidPassword(newPassword)) {
      onDone?.(`La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    if (newPassword === currentPassword) {
      onDone?.('La nueva contraseña debe ser distinta de la actual.');
      return;
    }
    this.repository.changePassword(currentPassword, newPassword).subscribe({
      next: () => onDone?.(null),
      error: (err: Error) => onDone?.(err.message),
    });
  }

  /** Command (called by Orders when a payment confirms): the API credits the
   *  RedSport points, so read the account again to show the new balance */
  reloadProfile(): void {
    const user = this._currentUser();
    if (!user) return;
    this.repository.refresh(user).subscribe({
      next: fresh => {
        if (this._currentUser()?.id === fresh.id) this._currentUser.set(fresh);
      },
      error: () => {},
    });
  }

  /** Command: save/update the customer's delivery data (first checkout or "Mi cuenta" edit) */
  saveDeliveryInfo(
    deliveryInfo: DeliveryInfo,
    onDone?: (error: string | null) => void
  ): void {
    this.repository.saveDeliveryInfo(deliveryInfo).subscribe({
      next: saved => {
        const user = this._currentUser();
        if (user) {
          const updated = { ...user, deliveryInfo: saved };
          this.repository.saveUser(updated);
          this._currentUser.set(updated);
        }
        onDone?.(null);
      },
      error: (err: Error) => onDone?.(err.message),
    });
  }

  /** Shared flow: loading → success closes the modal, failure shows the message */
  private authenticate(request: Observable<User>): void {
    if (this._loading()) return; // no double-submit
    this._loading.set(true);
    this._error.set(null);
    request.subscribe({
      next: user => {
        this._currentUser.set(user);
        this._loading.set(false);
        this._modalOpen.set(false);
        // Staff go straight to their panel; customers stay where they were
        const home = panelHomeFor(user.role);
        if (home) void this.router.navigateByUrl(home);
      },
      error: (err: Error) => {
        this._error.set(err.message);
        this._loading.set(false);
      },
    });
  }
}
