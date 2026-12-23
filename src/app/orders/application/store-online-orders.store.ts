import { Injectable, computed, inject, signal } from '@angular/core';
import { StoreOnlineOrder, splitStoreOrders } from '../domain/store-online-order.model';
import { StoreOnlineOrdersRepository } from '../infrastructure/store-online-orders.repository';
import { messageFrom } from '../../identity/infrastructure/auth.repository';

/** Pedidos web para la caja: por tomar (de todas las tiendas) y los que tomó la suya. */
@Injectable({ providedIn: 'root' })
export class StoreOnlineOrdersStore {
  private repository = inject(StoreOnlineOrdersRepository);

  private _orders = signal<StoreOnlineOrder[]>([]);
  private _loading = signal(false);
  private _error = signal<string | null>(null);
  private _taking = signal<string | null>(null);
  private _takeError = signal<{ id: string; message: string } | null>(null);

  readonly orders = this._orders.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  /** Pedido que se está tomando (el botón no se puede pulsar dos veces). */
  readonly taking = this._taking.asReadonly();
  readonly takeError = this._takeError.asReadonly();

  private readonly split = computed(() => splitStoreOrders(this._orders()));
  readonly toTake = computed(() => this.split().toTake);
  readonly mine = computed(() => this.split().mine);
  readonly toDispatch = computed(() => this.split().toDispatch);
  readonly dispatched = computed(() => this.split().dispatched);
  readonly helping = computed(() => this.split().helping);
  readonly unitsToPrepare = computed(() =>
    this.toDispatch().reduce((sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0), 0)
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

  /** La tienda marca el pedido como despachado (salió de la tienda). */
  dispatch(id: string): void {
    if (this._taking()) return;
    this._taking.set(id);
    this._takeError.set(null);
    this.repository.dispatch(id).subscribe({
      next: () => {
        this._taking.set(null);
        this.load();
      },
      error: err => {
        this._taking.set(null);
        this._takeError.set({ id, message: messageFrom(err, 'No se pudo marcar como despachado.') });
        this.load();
      },
    });
  }

  /** La tienda toma el pedido; si otra se adelantó, se avisa y se recarga la lista. */
  take(id: string): void {
    if (this._taking()) return;
    this._taking.set(id);
    this._takeError.set(null);
    this.repository.take(id).subscribe({
      next: () => {
        this._taking.set(null);
        this.load();
      },
      error: err => {
        this._taking.set(null);
        this._takeError.set({ id, message: messageFrom(err, 'No se pudo tomar el pedido.') });
        this.load();
      },
    });
  }
}
