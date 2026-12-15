import { Injectable, computed, inject, signal } from '@angular/core';
import { StoreOnlineOrder } from '../domain/store-online-order.model';
import { StoreOnlineOrdersRepository } from '../infrastructure/store-online-orders.repository';
import { messageFrom } from '../../identity/infrastructure/auth.repository';

/** Web orders this tienda must prepare (read-only: the admin still advances the dispatch). */
@Injectable({ providedIn: 'root' })
export class StoreOnlineOrdersStore {
  private repository = inject(StoreOnlineOrdersRepository);

  private _orders = signal<StoreOnlineOrder[]>([]);
  private _loading = signal(false);
  private _error = signal<string | null>(null);

  readonly orders = this._orders.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly unitsToPrepare = computed(() =>
    this._orders().reduce((sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0), 0)
  );

  load(): void {
    this._loading.set(true);
    this._error.set(null);
    this.repository.list().subscribe({
      next: orders => {
        this._orders.set(orders);
        this._loading.set(false);
      },
      error: err => {
        this._error.set(messageFrom(err));
        this._loading.set(false);
      },
    });
  }
}
