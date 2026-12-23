import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CatalogStore } from '../../../application/catalog.store';
import { colorLabel, sizeLabel } from '../../../domain/product-filtering';
import { STOCK_FILTER_LABELS, StockFilter, isLowStock, matchesStockFilter } from '../../../domain/stock-filter';
import { UnsavedChangesAware } from '../../../../layout/unsaved-changes.guard';
import { AdminCatalogRepository, StockLevel } from '../../../infrastructure/admin-catalog.repository';
import { messageFrom } from '../../../../identity/infrastructure/auth.repository';
import { vibrateOnSave } from '../../../../core/haptics';

/** Flat inventory row: one variant = one SKU = one stock number */
interface StockRow {
  productId: string;
  productName: string;
  published: boolean;
  sku: string;
  size: string;
  color: string;
  stock: number;         // what the input shows (draft if edited) — units on the shelf
  originalStock: number; // units on the shelf according to the API
  reserved: number;      // held by unpaid web orders: the shelf can't go below this
  modified: boolean;
}

@Component({
  selector: 'app-admin-inventory-page',
  templateUrl: './admin-inventory-page.html',
  styleUrl: './admin-inventory-page.scss',
})
export class AdminInventoryPage implements OnInit, UnsavedChangesAware {
  readonly store = inject(CatalogStore);
  private repository = inject(AdminCatalogRepository);

  /** Physical stock per SKU from GET /admin/inventory (with its version) */
  private _levels = signal<Map<string, StockLevel>>(new Map());
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly saved = signal(false);
  readonly colorLabel = colorLabel;
  readonly sizeLabel = sizeLabel;

  readonly search = signal('');
  /** Todos / Stock bajo / Agotados, on the stock saved in the API */
  readonly stockFilter = signal<StockFilter>('todos');
  readonly stockFilters = Object.keys(STOCK_FILTER_LABELS) as StockFilter[];
  readonly stockFilterLabels = STOCK_FILTER_LABELS;

  /** Blocked-exit feedback: the page shakes and Guardar/Descartar pulse */
  readonly blocked = signal(false);

  hasUnsavedChanges(): boolean {
    return this.pendingCount() > 0;
  }

  notifyBlockedNavigation(): void {
    if (this.blocked()) return;
    this.blocked.set(true);
    setTimeout(() => this.blocked.set(false), 1200);
  }

  // ===== Store filter — the SKU's last segment IS the store code (T1, T2...) =====
  readonly selectedStore = signal<string>('T1');

  readonly availableStores = computed(() =>
    [...new Set(
      this.store.allProducts().flatMap(p => p.variants.map(v => v.sku.split('-').at(-1)!))
    )].sort()
  );

  selectStore(code: string): void {
    this.selectedStore.set(code);
  }

  /** DRAFT edits (sku → new stock). Nothing touches the catalog until
   *  "Guardar cambios" — a typo must never alter live stock. */
  private _pending = signal<Map<string, number>>(new Map());

  readonly pendingCount = computed(() => this._pending().size);

  /** Inventory operates on VARIANTS (SKU is the Published Language), not products */
  private storeRows = computed<StockRow[]>(() => {
    const query = this.search().trim().toLowerCase();
    const pending = this._pending();
    return this.store.allProducts()
      .flatMap(p =>
        p.variants.map(v => {
          const draft = pending.get(v.sku);
          const level = this._levels().get(v.sku);
          const onHand = level?.onHand ?? v.totalStock;
          return {
            productId: p.id,
            productName: p.name,
            published: p.published,
            sku: v.sku,
            size: v.size,
            color: v.color,
            stock: draft ?? onHand,
            originalStock: onHand,
            reserved: level?.reserved ?? 0,
            modified: draft !== undefined,
          };
        })
      )
      .filter(row =>
        row.sku.endsWith(`-${this.selectedStore()}`) &&
        (!query ||
          row.sku.toLowerCase().includes(query) ||
          row.productName.toLowerCase().includes(query))
      );
  });

  /** What the table shows: the tienda's rows narrowed by the stock filter */
  readonly rows = computed<StockRow[]>(() =>
    this.storeRows().filter(row => matchesStockFilter(row.originalStock, this.stockFilter()))
  );

  readonly outOfStockCount = computed(() => this.storeRows().filter(r => r.originalStock === 0).length);
  readonly lowStockCount = computed(() => this.storeRows().filter(r => isLowStock(r.originalStock)).length);

  filterCount(filter: StockFilter): number {
    return this.storeRows().filter(r => matchesStockFilter(r.originalStock, filter)).length;
  }

  selectStockFilter(filter: StockFilter): void {
    this.stockFilter.set(filter);
  }

  ngOnInit(): void {
    this.store.loadAdminCatalog();
    this.loadLevels();
  }

  private loadLevels(): void {
    this.repository.getStock().subscribe({
      next: levels => this._levels.set(new Map(levels.map(l => [l.sku, l]))),
      error: err => this.error.set(messageFrom(err, 'No se pudo cargar el stock.')),
    });
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  /** Typing only updates the draft; same-as-original removes it from the draft */
  onStockInput(row: StockRow, event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    if (raw === '') return; // still typing
    this.setDraft(row, Math.max(0, Number(raw) || 0));
  }

  // ===== Quick +/- adjustment ("llegaron 25") =====
  readonly adjustingSku = signal<string | null>(null);
  readonly adjustSign = signal<1 | -1>(1);
  readonly adjustValue = signal('');

  startAdjust(row: StockRow, sign: 1 | -1): void {
    this.adjustingSku.set(row.sku);
    this.adjustSign.set(sign);
    this.adjustValue.set('');
  }

  onAdjustInput(event: Event): void {
    this.adjustValue.set((event.target as HTMLInputElement).value);
  }

  applyAdjust(row: StockRow): void {
    const amount = Math.trunc(Number(this.adjustValue()));
    if (!isNaN(amount) && amount > 0) {
      this.setDraft(row, Math.max(0, row.stock + this.adjustSign() * amount));
    }
    this.cancelAdjust();
  }

  cancelAdjust(): void {
    this.adjustingSku.set(null);
    this.adjustValue.set('');
  }

  /** Single entry point into the draft (manual edits and +/- adjustments alike) */
  private setDraft(row: StockRow, value: number): void {
    const pending = new Map(this._pending());
    if (value === row.originalStock) {
      pending.delete(row.sku);
    } else {
      pending.set(row.sku, value);
    }
    this._pending.set(pending);
  }

  /** Command: save every drafted change at once (all or nothing in the API).
   *  If someone else changed one of these SKUs meanwhile, nothing is saved and
   *  the fresh numbers are loaded so the admin can check them. */
  applyChanges(): void {
    vibrateOnSave();
    if (this.saving() || this._pending().size === 0) return;
    const levels = this._levels();
    const items = [...this._pending()].map(([sku, onHand]) => ({
      sku,
      onHand,
      version: levels.get(sku)?.version ?? 0,
    }));
    const tooLow = items.find(i => i.onHand < (levels.get(i.sku)?.reserved ?? 0));
    if (tooLow) {
      this.error.set(
        `${tooLow.sku}: no puede quedar por debajo de las ${levels.get(tooLow.sku)?.reserved} unidades apartadas por pedidos sin pagar.`
      );
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.saved.set(false);
    this.repository.adjustStock(items).subscribe({
      next: updated => {
        const next = new Map(this._levels());
        for (const level of updated) next.set(level.sku, level);
        this._levels.set(next);
        this.store.applyAvailableStock(new Map(updated.map(l => [l.sku, l.available])));
        this._pending.set(new Map());
        this.saving.set(false);
        this.saved.set(true);
      },
      error: err => {
        this.saving.set(false);
        this.error.set(messageFrom(err, 'No se pudo guardar el stock.'));
        this.loadLevels();
      },
    });
  }

  /** Back out of everything: inputs re-render with the real stock */
  discardChanges(): void {
    this._pending.set(new Map());
  }
}
