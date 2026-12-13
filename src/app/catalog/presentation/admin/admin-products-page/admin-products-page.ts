import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { CatalogStore } from '../../../application/catalog.store';
import { totalStock } from '../../../domain/product-badges';
import { Product } from '../../../domain/product.model';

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
