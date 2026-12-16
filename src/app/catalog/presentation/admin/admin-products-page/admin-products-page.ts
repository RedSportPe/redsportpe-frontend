import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { CatalogStore } from '../../../application/catalog.store';
import { totalStock } from '../../../domain/product-badges';
import { Product } from '../../../domain/product.model';
import { STOCK_FILTER_LABELS, StockFilter, filterProducts, isLowStock } from '../../../domain/stock-filter';

@Component({
  selector: 'app-admin-products-page',
  imports: [RouterLink, CurrencyPipe],
  templateUrl: './admin-products-page.html',
  styleUrl: './admin-products-page.scss',
})
export class AdminProductsPage implements OnInit {
  readonly store = inject(CatalogStore);

  readonly totalStock = totalStock;
  readonly deleteError = signal<string | null>(null);
  readonly busyId = signal<string | null>(null);
  readonly isLowStock = isLowStock;

  // Search (name, category, SKU) + stock filter on the product's total stock
  readonly query = signal('');
  readonly stockFilter = signal<StockFilter>('todos');
  readonly stockFilters = Object.keys(STOCK_FILTER_LABELS) as StockFilter[];
  readonly stockFilterLabels = STOCK_FILTER_LABELS;
  readonly products = computed(() =>
    filterProducts(this.store.allProducts(), this.query(), this.stockFilter())
  );

  filterCount(filter: StockFilter): number {
    return filterProducts(this.store.allProducts(), this.query(), filter).length;
  }

  onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  ngOnInit(): void {
    this.store.loadAdminCatalog();
  }

  onTogglePublished(product: Product): void {
    this.deleteError.set(null);
    this.store.togglePublished(product.id, error => {
      if (error) this.deleteError.set(error);
    });
  }

  /** The API refuses while the product has active (undelivered) orders */
  onDelete(product: Product): void {
    if (this.busyId()) return;
    if (!confirm(`¿Eliminar "${product.name}"? Ya no se verá en la tienda.`)) return;
    this.busyId.set(product.id);
    this.deleteError.set(null);
    this.store.deleteProduct(product.id, error => {
      this.busyId.set(null);
      if (error) {
        this.deleteError.set(
          error === 'El producto tiene pedidos activos'
            ? `"${product.name}" tiene pedidos activos asociados — no se puede eliminar hasta que se entreguen.`
            : error
        );
      }
    });
  }
}
