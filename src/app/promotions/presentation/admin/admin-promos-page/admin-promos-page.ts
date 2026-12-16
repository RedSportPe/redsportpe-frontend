import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { PromotionsStore } from '../../../application/promotions.store';
import { CatalogStore } from '../../../../catalog/application/catalog.store';
import { Promotion } from '../../../domain/promotion.model';
import {
  isExpired,
  isDepleted,
  promoPrice,
  discountPercent,
  remainingPromoUnits,
} from '../../../domain/promotion-rules';
import { UnsavedChangesAware } from '../../../../layout/unsaved-changes.guard';
import { confirmDeletePromotion } from '../../../../core/delete-confirmations';

@Component({
  selector: 'app-admin-promos-page',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './admin-promos-page.html',
  styleUrl: './admin-promos-page.scss',
})
export class AdminPromosPage implements OnInit, UnsavedChangesAware {
  readonly store = inject(PromotionsStore);
  readonly catalogStore = inject(CatalogStore);

  /** Blocked-exit feedback: the create card shakes and its button pulses */
  readonly blocked = signal(false);

  /** Any half-filled field counts as work in progress */
  hasUnsavedChanges(): boolean {
    return (
      this.productId() !== '' ||
      this.discountAmount() > 0 ||
      this.endsAt() !== '' ||
      this.maxUnits().trim() !== ''
    );
  }

  notifyBlockedNavigation(): void {
    if (this.blocked()) return;
    this.blocked.set(true);
    setTimeout(() => this.blocked.set(false), 1200);
  }

  readonly promoPrice = promoPrice;
  readonly discountPercent = discountPercent;
  readonly remainingPromoUnits = remainingPromoUnits;

  // Form state — mirrors the business flow: product, amount to subtract,
  // optional deadline, optional unit cap
  readonly productId = signal('');
  readonly discountAmount = signal(0);
  readonly endsAt = signal('');     // '' = no deadline
  readonly maxUnits = signal('');   // '' = whole stock

  readonly selectedProduct = computed(() =>
    this.catalogStore.allProducts().find(p => p.id === this.productId())
  );

  /** Live preview: "S/ 139.90 → S/ 100.90 (-28%)" */
  readonly preview = computed(() => {
    const product = this.selectedProduct();
    const amount = this.discountAmount();
    if (!product || amount <= 0 || amount >= product.price) return null;
    const promo = { id: '', productId: product.id, discountAmount: amount };
    return {
      regular: product.price,
      promo: promoPrice(product.price, promo),
      percent: discountPercent(product.price, promo),
    };
  });

  /** Business rule: one active promo per product */
  readonly productAlreadyOnPromo = computed(() =>
    this.store.activePromotions().some(p => p.productId === this.productId())
  );

  readonly canCreate = computed(() => {
    const product = this.selectedProduct();
    if (!product || this.productAlreadyOnPromo()) return false;
    const amount = this.discountAmount();
    if (amount <= 0 || amount >= product.price) return false;
    const units = this.maxUnits().trim();
    if (units !== '' && (!/^\d+$/.test(units) || Number(units) <= 0)) return false;
    return true;
  });

  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.store.loadAdminPromos();
  }

  remove(promo: Promotion): void {
    if (!confirm(confirmDeletePromotion(this.productName(promo)))) return;
    this.error.set(null);
    this.store.deletePromotion(promo.id, error => {
      if (error) this.error.set(error);
    });
  }

  onProduct(event: Event): void {
    this.productId.set((event.target as HTMLSelectElement).value);
  }

  onAmount(event: Event): void {
    this.discountAmount.set(Number((event.target as HTMLInputElement).value) || 0);
  }

  onEndsAt(event: Event): void {
    this.endsAt.set((event.target as HTMLInputElement).value);
  }

  onMaxUnits(event: Event): void {
    this.maxUnits.set((event.target as HTMLInputElement).value);
  }

  /** Explicit way out: empties the form so the guard lets you leave */
  clearForm(): void {
    this.productId.set('');
    this.discountAmount.set(0);
    this.endsAt.set('');
    this.maxUnits.set('');
  }

  create(): void {
    if (!this.canCreate() || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    this.store.createPromotion(
      {
        productId: this.productId(),
        discountAmount: Math.round(this.discountAmount() * 100) / 100,
        endsAt: this.endsAt() || undefined,
        maxUnits: this.maxUnits().trim() ? Number(this.maxUnits()) : undefined,
      },
      error => {
        this.saving.set(false);
        if (error) {
          this.error.set(error);
          return;
        }
        this.clearForm();
      }
    );
  }

  productName(promo: Promotion): string {
    return (
      this.catalogStore.allProducts().find(p => p.id === promo.productId)?.name ??
      `(producto ${promo.productId})`
    );
  }

  productPrice(promo: Promotion): number {
    return this.catalogStore.allProducts().find(p => p.id === promo.productId)?.price ?? 0;
  }

  status(promo: Promotion): 'Activa' | 'Expirada' | 'Agotada' {
    if (isExpired(promo)) return 'Expirada';
    if (isDepleted(promo)) return 'Agotada';
    return 'Activa';
  }
}
