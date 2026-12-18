import { Component, computed, inject, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Product } from '../../../domain/product.model';
import { isSoldOut, isLowStock, isNew } from '../../../domain/product-badges';
import { CatalogStore } from '../../../application/catalog.store';
import { AuthStore } from '../../../../identity/application/auth.store';
import { PromotionsStore } from '../../../../promotions/application/promotions.store';
import { discountPercent, promoPrice } from '../../../../promotions/domain/promotion-rules';
import { RouterLink } from '@angular/router';
import { colorHex, colorSwatches, ColorSwatch } from '../../../domain/product-colors';
import { colorLabel } from '../../../domain/product-filtering';
import { ColorDot } from '../color-dot/color-dot';

/** Dots shown on a card before "+N" */
const MAX_DOTS = 5;

@Component({
  selector: 'app-product-card',
  imports: [CurrencyPipe, RouterLink, ColorDot],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
})
export class ProductCard {
  product = input.required<Product>();

  readonly store = inject(CatalogStore);
  private authStore = inject(AuthStore);
  private promotionsStore = inject(PromotionsStore);
  readonly isSoldOut = isSoldOut;
  readonly isLowStock = isLowStock;
  readonly isNew = isNew;
  readonly colorHex = colorHex;
  readonly colorLabel = colorLabel;

  /** Color dots of the product (only when it comes in more than one color) */
  readonly swatches = computed(() => {
    const all = colorSwatches(this.product());
    return all.length > 1 ? all : [];
  });
  readonly visibleSwatches = computed(() => this.swatches().slice(0, MAX_DOTS));
  readonly extraSwatches = computed(() => Math.max(0, this.swatches().length - MAX_DOTS));

  /** The dot the visitor clicked: the card shows that color's photo */
  readonly chosen = signal<ColorSwatch | null>(null);

  readonly image = computed(() => {
    const index = this.chosen()?.imageIndex;
    const images = this.product().images;
    return index != null && images?.[index] ? images[index] : this.product().imageUrl;
  });

  /** The detail page opens on the chosen color */
  readonly linkParams = computed(() => {
    const color = this.chosen()?.color;
    return color ? { color } : {};
  });

  chooseColor(event: Event, swatch: ColorSwatch): void {
    // The dots live INSIDE the card's <a>: don't navigate, just swap the photo
    event.preventDefault();
    event.stopPropagation();
    this.chosen.set(swatch);
  }

  /** Active promo of this product, if the page loaded promotions (home, catálogo, favoritos). */
  private readonly promo = computed(() =>
    this.promotionsStore.promoByProductId().get(this.product().id),
  );

  readonly promoPrice = computed(() => {
    const promo = this.promo();
    return promo ? promoPrice(this.product().price, promo) : null;
  });

  readonly discountPercent = computed(() => {
    const promo = this.promo();
    return promo ? discountPercent(this.product().price, promo) : null;
  });

  onFavoriteClick(event: Event): void {
    // The heart lives INSIDE the card's <a>: preventDefault stops the anchor's
    // native navigation and stopPropagation keeps routerLink from firing.
    event.preventDefault();
    event.stopPropagation();
    // Business rule: no anonymous favorites — hearting requires an account
    if (!this.authStore.isAuthenticated()) {
      this.authStore.openModal('login');
      return;
    }
    this.store.toggleFavorite(this.product().id);
  }
}
