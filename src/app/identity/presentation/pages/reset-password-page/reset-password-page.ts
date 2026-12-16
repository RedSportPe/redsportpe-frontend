import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { AuthStore } from '../../../application/auth.store';
import { isWellFormedResetToken } from '../../../domain/credentials-rules';

/** /restablecer-contrasena?token=... — opened from the "Crea una nueva contraseña" email. */
@Component({
  selector: 'app-reset-password-page',
  templateUrl: './reset-password-page.html',
  styleUrl: './reset-password-page.scss',
})
export class ResetPasswordPage {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  readonly store = inject(AuthStore);

  readonly token = toSignal(
    this.route.queryParamMap.pipe(map(params => params.get('token') ?? '')),
    { initialValue: '' }
  );
  readonly validLink = computed(() => isWellFormedResetToken(this.token()));

  readonly password = signal('');
  readonly confirm = signal('');
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly done = signal(false);

  readonly differ = computed(() => this.confirm() !== '' && this.password() !== this.confirm());
  readonly canSave = computed(
    () => this.password() !== '' && this.password() === this.confirm() && !this.saving()
  );

  onInput(field: 'password' | 'confirm', event: Event): void {
    this[field].set((event.target as HTMLInputElement).value);
    this.error.set(null);
  }

  save(event: Event): void {
    event.preventDefault();
    if (!this.canSave()) return;
    this.saving.set(true);
    this.store.resetPassword(this.token(), this.password(), error => {
      this.saving.set(false);
      this.error.set(error);
      if (!error) this.done.set(true);
    });
  }

  /** After the change: sign in with the new password */
  login(): void {
    void this.router.navigateByUrl('/');
    this.store.openModal('login');
  }

  /** Expired or broken link: ask for a new one */
  askAgain(): void {
    void this.router.navigateByUrl('/');
    this.store.openModal('forgot');
  }
}
