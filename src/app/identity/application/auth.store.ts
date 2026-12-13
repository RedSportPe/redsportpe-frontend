import { Injectable, inject, signal, computed, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { AuthRepository } from '../infrastructure/auth.repository';
import { User } from '../domain/user.model';
import {
  isValidEmail,
  isValidPassword,
  MIN_PASSWORD_LENGTH,
} from '../domain/credentials-rules';
import { DeliveryInfo } from '../domain/delivery-info.model';

export type AuthMode = 'login' | 'register';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private repository = inject(AuthRepository);

  // Private state — the session lives in sessionStorage (survives a reload,
  // ends when the tab closes); the API is the real authority.
  private _currentUser = signal<User | null>(this.repository.savedUser);
  private _modalOpen = signal(false);
  private _mode = signal<AuthMode>('login');
  private _loading = signal(false);
  private _error = signal<string | null>(null);

  // Public read-only state
  readonly currentUser = this._currentUser.asReadonly();
  readonly modalOpen = this._modalOpen.asReadonly();
  readonly mode = this._mode.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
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
    this._modalOpen.set(true);
  }

  closeModal(): void {
    this._modalOpen.set(false);
    this._error.set(null);
  }

  switchMode(mode: AuthMode): void {
    this._mode.set(mode);
    this._error.set(null);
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
      },
      error: (err: Error) => {
        this._error.set(err.message);
        this._loading.set(false);
      },
    });
  }
}
