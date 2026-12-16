import { Component, HostListener, inject } from '@angular/core';
import { OnlineSalesNoticeStore } from '../../../application/online-sales-notice.store';
import { UnderConstructionCard } from '../under-construction-card/under-construction-card';

/** El aviso "Aún en construcción" sobre la página (al pedir el carrito o agregar una prenda). */
@Component({
  selector: 'app-under-construction-dialog',
  imports: [UnderConstructionCard],
  template: `
    @if (notice.isOpen()) {
      <div class="backdrop" (click)="notice.close()">
        <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="uc-title" (click)="$event.stopPropagation()">
          <button type="button" class="close" (click)="notice.close()" aria-label="Cerrar">✕</button>
          <app-under-construction-card (leave)="notice.close()" />
        </div>
      </div>
    }
  `,
  styles: `
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 1000;
      background: var(--rs-overlay);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem;
    }
    .dialog { position: relative; width: 100%; max-width: 460px; }
    .close {
      position: absolute;
      top: 0.6rem;
      right: 0.8rem;
      z-index: 1;
      background: none;
      border: none;
      color: var(--rs-text-muted);
      font-size: 1.1rem;
      cursor: pointer;
    }
  `,
})
export class UnderConstructionDialog {
  readonly notice = inject(OnlineSalesNoticeStore);

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.notice.close();
  }
}
