import { Component, ElementRef, afterNextRender, computed, inject, output, signal, viewChild } from '@angular/core';
import { AccountDeletionStore } from '../../../application/account-deletion.store';
import {
  ACCOUNT_DELETION_CONSEQUENCES,
  canSubmitDeletion,
  ordersInProgressNotice,
} from '../../../domain/account-deletion.model';

/** "¿Deseas borrar tu cuenta?": overlay on top of Mi cuenta → Otros. */
@Component({
  selector: 'app-delete-account-dialog',
  templateUrl: './delete-account-dialog.html',
  styleUrl: './delete-account-dialog.scss',
  host: {
    '(document:keydown.escape)': 'close()',
  },
})
export class DeleteAccountDialog {
  readonly store = inject(AccountDeletionStore);
  readonly closed = output<void>();

  readonly consequences = ACCOUNT_DELETION_CONSEQUENCES;

  readonly password = signal('');
  readonly confirmation = signal('');
  readonly code = signal('');

  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>('cancelButton');

  readonly inProgress = computed(() => ordersInProgressNotice(this.store.check()?.ordersInProgress ?? 0));

  readonly canSubmit = computed(() => {
    const check = this.store.check();
    return (
      !!check &&
      !this.store.busy() &&
      canSubmitDeletion(check, {
        password: this.password(),
        confirmation: this.confirmation(),
        code: this.code(),
      })
    );
  });

  constructor() {
    this.store.load();
    // Safe default: focus "Cancelar", never the red button
    afterNextRender(() => this.cancelButton()?.nativeElement.focus());
  }

  onInput(target: 'password' | 'confirmation' | 'code', event: Event): void {
    this[target].set((event.target as HTMLInputElement).value);
    this.store.clearError();
  }

  submit(): void {
    if (!this.canSubmit()) return;
    this.store.delete({
      password: this.password(),
      confirmation: this.confirmation(),
      code: this.code(),
    });
  }

  close(): void {
    if (this.store.busy()) return;
    this.store.clearError();
    this.closed.emit();
  }
}
