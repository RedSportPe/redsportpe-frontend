import { Component, computed, inject, OnInit, signal, viewChild, ElementRef } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { CatalogStore } from '../../../../catalog/application/catalog.store';
import { PromotionsStore } from '../../../../promotions/application/promotions.store';
import { colorLabel, sizeLabel } from '../../../../catalog/domain/product-filtering';
import { isValidSku } from '../../../../catalog/domain/sku.value-object';
import { promoPrice, discountPercent } from '../../../../promotions/domain/promotion-rules';
import { ScanDetector } from '../scan-detection';
import { RegisterSearch } from '../register-search';
import { RegisterSearchList } from '../register-search-list/register-search-list';
import { RegisterMatch } from '../../../domain/register-search';
import { Product, Variant } from '../../../../catalog/domain/product.model';
import { AuthStore } from '../../../../identity/application/auth.store';

interface PriceCheckResult {
  imageUrl: string;
  category: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  stock: number;
  regularPrice: number;
  promoPrice: number | null;
  discountPercent: number | null;
}

/** Read-only counter tool: the cashier scans a product a customer is asking
 *  about and sees its price/promo/stock — nothing is added to any sale. */
@Component({
  selector: 'app-price-check-page',
  imports: [CurrencyPipe, RegisterSearchList],
  templateUrl: './price-check-page.html',
  styleUrl: './price-check-page.scss',
})
export class PriceCheckPage implements OnInit {
  private catalogStore = inject(CatalogStore);
  private promotionsStore = inject(PromotionsStore);
  private authStore = inject(AuthStore);

  readonly colorLabel = colorLabel;
  readonly sizeLabel = sizeLabel;

  private scanBox = viewChild<ElementRef<HTMLInputElement>>('scanBox');
  private scanDetector = new ScanDetector();

  readonly skuCode = signal('');
  readonly result = signal<PriceCheckResult | null>(null);
  readonly notFoundCode = signal<string | null>(null);
  /** Shown when Enter can't tell which of several matches the cashier means */
  readonly chooseHint = signal(false);

  /** Search by words ("conjunto nova") with a drop-down, besides the SKU */
  readonly search = new RegisterSearch(
    this.catalogStore.allProducts,
    computed(() => this.authStore.currentUser()?.storeCode),
  );
  readonly matchPrice = (match: RegisterMatch): number => {
    const promo = this.promotionsStore.promoByProductId().get(match.product.id);
    return promo ? promoPrice(match.product.price, promo) : match.product.price;
  };

  ngOnInit(): void {
    this.catalogStore.loadRegisterCatalog();
    this.promotionsStore.loadPromos();
  }

  onScanInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.skuCode.set(value);
    this.search.type(value);
    this.chooseHint.set(false);

    const isScannerBurst = this.scanDetector.observe(value);
    const code = value.trim().toUpperCase();
    if (isScannerBurst && isValidSku(code)) {
      this.lookup();
    }
  }

  /** ↑ ↓ move through the list, Enter consults, Escape closes the list */
  onScanKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.search.move(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Escape') {
      this.search.close();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      this.lookup();
    }
  }

  /** Enter or "Consultar": an exact SKU wins (the scanner), then the row
   *  picked with the arrows, then a single match */
  lookup(): void {
    const code = this.skuCode().trim().toUpperCase();
    if (!code) return;

    const chosen = this.search.active();
    if (chosen) {
      this.pickMatch(chosen);
      return;
    }
    const found = this.findBySku(code);
    if (found) {
      this.show(found.product, found.variant);
      return;
    }
    const matches = code.includes('-') ? [] : this.search.allMatches();
    if (matches.length === 1) {
      this.pickMatch(matches[0]);
      return;
    }
    if (matches.length > 1) {
      this.chooseHint.set(true);
      return;
    }
    this.result.set(null);
    this.notFoundCode.set(this.skuCode().trim());
    this.clearScanBox();
    this.focusScanner();
  }

  pickMatch(match: RegisterMatch): void {
    this.show(match.product, match.variant);
  }

  private findBySku(code: string): { product: Product; variant: Variant } | null {
    for (const product of this.catalogStore.allProducts()) {
      const variant = product.variants.find(v => v.sku === code);
      if (variant) return { product, variant };
    }
    return null;
  }

  private show(product: Product, variant: Variant): void {
    const promo = this.promotionsStore.promoByProductId().get(product.id);
    this.result.set({
      imageUrl: product.imageUrl,
      category: product.category,
      productName: product.name,
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      stock: variant.totalStock,
      regularPrice: product.price,
      promoPrice: promo ? promoPrice(product.price, promo) : null,
      discountPercent: promo ? discountPercent(product.price, promo) : null,
    });
    this.notFoundCode.set(null);
    this.chooseHint.set(false);
    this.clearScanBox();
    this.focusScanner();
  }

  private clearScanBox(): void {
    this.skuCode.set('');
    this.search.clear();
    this.scanDetector.reset();
    const box = this.scanBox()?.nativeElement;
    if (box) box.value = '';
  }

  private focusScanner(): void {
    setTimeout(() => this.scanBox()?.nativeElement.focus(), 0);
  }
}
