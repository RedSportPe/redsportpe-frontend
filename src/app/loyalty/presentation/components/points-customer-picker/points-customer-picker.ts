import { Component, inject, input, model, signal } from '@angular/core';
import { CustomerCard, parseCustomerQuery } from '../../../domain/loyalty.model';
import { LoyaltyRepository } from '../../../infrastructure/loyalty.repository';
import { messageFrom } from '../../../../identity/infrastructure/auth.repository';

/** "Puntos RedSport" at the register: the cashier types the customer's email or
 *  cell (from their Datos de entrega), picks the half-hidden card and the sale
 *  gives that account its points. */
@Component({
  selector: 'app-points-customer-picker',
  templateUrl: './points-customer-picker.html',
  styleUrl: './points-customer-picker.scss',
})
export class PointsCustomerPicker {
  private repository = inject(LoyaltyRepository);

  /** The account that will get the points (null = nobody) */
  readonly selected = model<CustomerCard | null>(null);
  readonly label = input('Puntos RedSport (opcional)');

  readonly query = signal('');
  readonly results = signal<CustomerCard[] | null>(null);
  readonly searching = signal(false);
  readonly error = signal<string | null>(null);

  onInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.error.set(null);
    this.results.set(null);
  }

  search(): void {
    const parsed = parseCustomerQuery(this.query());
    if (!parsed) {
      this.error.set('Escribe el correo completo o el celular (9 dígitos) del cliente.');
      return;
    }
    this.searching.set(true);
    this.error.set(null);
    this.repository.findCustomers(parsed.value).subscribe({
      next: found => {
        this.searching.set(false);
        this.results.set(found);
        if (found.length === 1) this.pick(found[0]);
      },
      error: err => {
        this.searching.set(false);
        this.error.set(messageFrom(err, 'No se pudo buscar al cliente.'));
      },
    });
  }

  pick(card: CustomerCard): void {
    this.selected.set(card);
    this.results.set(null);
  }

  /** Back to an empty box (also called by the page after each sale) */
  clear(): void {
    this.selected.set(null);
    this.query.set('');
    this.results.set(null);
    this.error.set(null);
  }
}
