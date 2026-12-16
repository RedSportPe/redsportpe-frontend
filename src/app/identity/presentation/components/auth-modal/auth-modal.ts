import { Component, ElementRef, computed, inject, signal, effect, viewChild } from '@angular/core';
import { AuthStore } from '../../../application/auth.store';
import { GoogleSignInService } from '../../../infrastructure/google-sign-in.service';
import { TwoFactorQr } from '../two-factor-parts/two-factor-qr';
import { RecoveryCodesList } from '../two-factor-parts/recovery-codes-list';

@Component({
  selector: 'app-auth-modal',
  imports: [TwoFactorQr, RecoveryCodesList],
  templateUrl: './auth-modal.html',
  styleUrl: './auth-modal.scss',
  host: {
    '(document:keydown.escape)': 'store.closeModal()',
  },
})
export class AuthModal {
  readonly store = inject(AuthStore);
  readonly google = inject(GoogleSignInService);

  /** Where Google draws its official button (exists only while the modal is open) */
  private readonly googleButton = viewChild<ElementRef<HTMLElement>>('googleButton');

  readonly name = signal('');
  readonly email = signal('');
  readonly password = signal('');
  /** Google Authenticator code (or a backup code) */
  readonly code = signal('');

  /** Focus the code box as soon as the second step shows */
  private readonly codeInput = viewChild<ElementRef<HTMLInputElement>>('codeInput');

  readonly title = computed(() => {
    const mode = this.store.mode();
    if (mode === 'login') return 'Iniciar sesión';
    if (mode === 'forgot') return 'Recuperar contraseña';
    return 'Crear cuenta';
  });

  readonly submitLabel = computed(() => {
    const mode = this.store.mode();
    if (mode === 'login') return 'Iniciar sesión';
    if (mode === 'forgot') return 'Enviarme el enlace';
    return 'Registrarse';
  });

  constructor() {
    // Fresh form every time the modal opens
    effect(() => {
      if (this.store.modalOpen()) {
        this.name.set('');
        this.email.set('');
        this.password.set('');
      }
    });

    // Each new step starts with an empty code box
    effect(() => {
      this.store.step();
      this.code.set('');
    });

    effect(() => this.codeInput()?.nativeElement.focus());

    // Draw the Google button each time the modal (and its container) appears
    effect(() => {
      const container = this.googleButton()?.nativeElement;
      if (!container || !this.google.enabled) return;
      this.google
        .renderButton(container, (credential) => this.store.loginWithGoogle(credential))
        .catch((err: Error) => this.store.showError(err.message));
    });
  }

  onInput(field: 'name' | 'email' | 'password', event: Event): void {
    this[field].set((event.target as HTMLInputElement).value);
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    if (this.store.mode() === 'login') {
      this.store.login(this.email(), this.password());
    } else if (this.store.mode() === 'forgot') {
      this.store.requestPasswordReset(this.email());
    } else {
      this.store.register(this.name(), this.email(), this.password());
    }
  }

  onCodeInput(event: Event): void {
    this.code.set((event.target as HTMLInputElement).value);
  }

  onCode(event: Event): void {
    event.preventDefault();
    this.store.verifyTwoFactor(this.code());
  }

  onActivate(event: Event): void {
    event.preventDefault();
    this.store.activateTwoFactor(this.code());
  }
}
