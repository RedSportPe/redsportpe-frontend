import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { AuthStore } from '../../../application/auth.store';
import { MAX_PASSWORD_LENGTH } from '../../../domain/credentials-rules';
import { canChangePassword, passwordChangeChecks } from '../../../domain/account-changes';

type PasswordField = 'current' | 'next' | 'repeat';

/** "Contraseña" card in Mi cuenta (email accounts only; customers, admins and cashiers). */
@Component({
  selector: 'app-change-password-card',
  templateUrl: './change-password-card.html',
  styleUrl: './change-password-card.scss',
})
export class ChangePasswordCard {
  private readonly store = inject(AuthStore);
  private readonly firstInput = viewChild<ElementRef<HTMLInputElement>>('firstInput');

  readonly maxLength = MAX_PASSWORD_LENGTH;

  readonly open = signal(false);
  readonly current = signal('');
  readonly next = signal('');
  readonly repeat = signal('');
  /** One "Mostrar" switch for the three fields: simpler than an eye per box */
  readonly visible = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly changed = signal(false);

  readonly checks = computed(() => passwordChangeChecks(this.current(), this.next(), this.repeat()));
  readonly canSave = computed(
    () => canChangePassword(this.current(), this.next(), this.repeat()) && !this.saving()
  );

  start(): void {
    this.current.set('');
    this.next.set('');
    this.repeat.set('');
    this.visible.set(false);
    this.error.set(null);
    this.changed.set(false);
    this.open.set(true);
    setTimeout(() => this.firstInput()?.nativeElement.focus());
  }

  onInput(field: PasswordField, event: Event): void {
    this[field].set((event.target as HTMLInputElement).value);
    this.error.set(null);
  }

  save(event?: Event): void {
    event?.preventDefault();
    if (!this.canSave()) return;
    this.saving.set(true);
    this.error.set(null);
    this.store.changePassword(this.current(), this.next(), error => {
      this.saving.set(false);
      this.error.set(error);
      if (!error) {
        this.open.set(false);
        this.changed.set(true);
      }
    });
  }

  cancel(): void {
    this.open.set(false);
    this.error.set(null);
  }
}
