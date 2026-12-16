import { Component, inject, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../../../identity/application/auth.store';

/** Tarjeta "Aún en construcción": las compras por la web todavía no están abiertas. */
@Component({
  selector: 'app-under-construction-card',
  imports: [RouterLink],
  templateUrl: './under-construction-card.html',
  styleUrl: './under-construction-card.scss',
})
export class UnderConstructionCard {
  readonly authStore = inject(AuthStore);
  /** Se emite al elegir cualquier salida (el diálogo se cierra con esto). */
  readonly leave = output<void>();

  createAccount(): void {
    this.leave.emit();
    this.authStore.openModal('register');
  }
}
