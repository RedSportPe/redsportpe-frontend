import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TwoFactorStore } from '../../../application/two-factor.store';
import { TwoFactorQr } from '../two-factor-parts/two-factor-qr';
import { RecoveryCodesList } from '../two-factor-parts/recovery-codes-list';

type Action = 'none' | 'disable' | 'new-codes';

/** "Verificación en dos pasos" card in Mi cuenta (accounts with a password). */
@Component({
  selector: 'app-two-factor-card',
  imports: [DatePipe, TwoFactorQr, RecoveryCodesList],
  templateUrl: './two-factor-card.html',
  styleUrl: './two-factor-card.scss',
})
export class TwoFactorCard implements OnInit {
  readonly store = inject(TwoFactorStore);

  readonly action = signal<Action>('none');
  readonly code = signal('');
  readonly password = signal('');
  readonly turnedOff = signal(false);

  ngOnInit(): void {
    // The store is shared: start clean for whoever is signed in now
    this.store.cancelSetup();
    this.store.dismissRecoveryCodes();
    this.store.load();
  }

  onInput(field: 'code' | 'password', event: Event): void {
    this[field].set((event.target as HTMLInputElement).value);
    this.store.clearError();
  }

  startSetup(): void {
    this.code.set('');
    this.turnedOff.set(false);
    this.store.startSetup();
  }

  activate(): void {
    this.store.activate(this.code());
  }

  open(action: Action): void {
    this.code.set('');
    this.password.set('');
    this.store.clearError();
    this.action.set(action);
  }

  confirm(): void {
    if (this.action() === 'disable') {
      this.store.disable(this.password(), this.code(), () => {
        this.action.set('none');
        this.turnedOff.set(true);
      });
    } else {
      this.store.regenerateRecoveryCodes(this.code(), () => this.action.set('none'));
    }
  }
}
