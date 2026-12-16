import { Injectable, signal } from '@angular/core';

/** Aviso "Aún en construcción" que se abre sobre cualquier página de la tienda. */
@Injectable({ providedIn: 'root' })
export class OnlineSalesNoticeStore {
  private readonly _open = signal(false);
  readonly isOpen = this._open.asReadonly();

  open(): void {
    this._open.set(true);
  }

  close(): void {
    this._open.set(false);
  }
}
