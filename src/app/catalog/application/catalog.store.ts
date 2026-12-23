import { Injectable, inject, signal, computed, effect, untracked } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { CatalogRepository } from '../infrastructure/catalog.repository';
import { FavoritesRepository } from '../infrastructure/favorites.repository';
import { CatalogMetadataRepository } from '../infrastructure/catalog-metadata.repository';
import { AdminCatalogRepository, SaveProductRequest } from '../infrastructure/admin-catalog.repository';
import { messageFrom } from '../../identity/infrastructure/auth.repository';
import { ColorsStore } from './colors.store';
import { AuthStore } from '../../identity/application/auth.store';
import { Product } from '../domain/product.model';
import { SortOption, sortProducts } from '../domain/product-sorting';
import {
  GenderFilter,
  filterByCategory,
  filterByGender,
  filterByColor,
  filterBySize,
  sortSizes,
} from '../domain/product-filtering';
import { searchProducts } from '../domain/product-search';

type Done<T> = (error: string | null, result?: T) => void;

@Injectable({ providedIn: 'root' })
export class CatalogStore {
  private repository = inject(CatalogRepository);
  private favoritesRepository = inject(FavoritesRepository);
  private metadataRepository = inject(CatalogMetadataRepository);
  private adminRepository = inject(AdminCatalogRepository);
  private colorsStore = inject(ColorsStore);
  private authStore = inject(AuthStore);

  // Private state
  private _products = signal<Product[]>([]);
  private _loading = signal(false);
  private _sortOption = signal<SortOption>('relevance');
  private _categoryFilter = signal<string | 'all'>('all');
  private _genderFilter = signal<GenderFilter>('all');
  private _colorFilter = signal<string | 'all'>('all');
  private _sizeFilter = signal<string | 'all'>('all');
  // Favorites are saved in the customer's account (GET/PUT/DELETE /api/favorites)
  private _favorites = signal<Set<string>>(new Set());
  /** Whose favorites are loaded, so a refreshed session doesn't reload them */
  private favoritesOwner: string | null = null;
  private _selectedProduct = signal<Product | undefined>(undefined);
  private _loadingProduct = signal(false);
  private _searchQuery = signal('');

  // Public read-only state
  readonly loading = this._loading.asReadonly();
  readonly sortOption = this._sortOption.asReadonly();
  readonly categoryFilter = this._categoryFilter.asReadonly();
  readonly genderFilter = this._genderFilter.asReadonly();
  readonly colorFilter = this._colorFilter.asReadonly();
  readonly sizeFilter = this._sizeFilter.asReadonly();

  /** Customers only ever see published products; admin sees everything */
  private publishedProducts = computed(() => this._products().filter(p => p.published));
  /** The admin view: every product, published or not */
  readonly allProducts = computed(() => this._products());

  readonly featuredProducts = computed(() =>
    this.publishedProducts().filter(p => p.featured)
  );
  /** Available categories, derived from the actual products */
  readonly categories = computed(() =>
    [...new Set(this.publishedProducts().map(p => p.category))].sort()
  );
  /** Available colors, derived from the actual products' variants */
  readonly availableColors = computed(() =>
    [...new Set(
      this.publishedProducts().flatMap(p => p.variants.map(v => v.color))
    )].sort()
  );
  /** Available sizes, derived from variants, in business order (8-16, S-XXL) */
  readonly availableSizes = computed(() =>
    sortSizes([...new Set(
      this.publishedProducts().flatMap(p => p.variants.map(v => v.size))
    )])
  );
  /** The catalog view: search → category → gender → color → size → sort */
  readonly products = computed(() => {
    let result = searchProducts(this.publishedProducts(), this._searchQuery());
    result = filterByCategory(result, this._categoryFilter());
    result = filterByGender(result, this._genderFilter());
    result = filterByColor(result, this._colorFilter());
    result = filterBySize(result, this._sizeFilter());
    return sortProducts(result, this._sortOption());
  });
  /** Results counter for the UI */
  readonly resultsCount = computed(() => this.products().length);
  /** True when any filter differs from its default */
  readonly hasActiveFilters = computed(() =>
    this._searchQuery() !== '' ||
    this._categoryFilter() !== 'all' ||
    this._genderFilter() !== 'all' ||
    this._colorFilter() !== 'all' ||
    this._sizeFilter() !== 'all'
  );
  /** Newest products first (by createdAt), top 4 — for the home "Novedades" section */
  readonly newestProducts = computed(() =>
    [...this.publishedProducts()]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 4)
  );
  readonly selectedProduct = this._selectedProduct.asReadonly();
  readonly loadingProduct = this._loadingProduct.asReadonly();
  readonly searchQuery = this._searchQuery.asReadonly();

  constructor() {
    // Favorites follow the session: load them on sign-in, drop them on sign-out
    effect(() => {
      const userId = this.authStore.currentUser()?.id ?? null;
      untracked(() => this.syncFavorites(userId));
    });
  }

  loadCatalog(): void {
    // Cache-first: one read per visit (the admin list already holds everything).
    if (this._products().length > 0 || this._loading()) return;
    this._loading.set(true);
    forkJoin({
      products: this.repository.getPublishedProducts(),
      // Color names are a nice-to-have: the catalog still shows if they fail
      colors: this.metadataRepository.getColors().pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ products, colors }) => {
        // Register colors first so colorLabel() already knows every code
        this.colorsStore.register(colors);
        this._products.set(products);
        this._loading.set(false);
      },
      error: () => this._loading.set(false),
    });
  }

  private registerLoaded = false;

  /** The caja (role operator) also sells products hidden from the web catalog,
   *  e.g. one saved with stock while its photos arrive: GET /operator/products.
   *  It replaces the list once; the store views keep filtering by published. */
  loadRegisterCatalog(): void {
    if (this.registerLoaded) return;
    this.registerLoaded = true;
    this._loading.set(true);
    forkJoin({
      products: this.repository.getRegisterProducts(),
      colors: this.metadataRepository.getColors().pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ products, colors }) => {
        this.colorsStore.register(colors);
        this._products.set(products);
        this._loading.set(false);
      },
      error: () => {
        this.registerLoaded = false;
        this._loading.set(false);
      },
    });
  }

  private syncFavorites(userId: string | null): void {
    if (userId === this.favoritesOwner) return;
    this.favoritesOwner = userId;
    this._favorites.set(new Set());
    if (!userId) return;
    this.favoritesRepository.getFavoriteIds().subscribe({
      next: ids => {
        // Ignore a late answer if the session changed meanwhile
        if (this.favoritesOwner === userId) this._favorites.set(new Set(ids));
      },
      error: () => {},
    });
  }

  changeSort(option: SortOption): void {
    this._sortOption.set(option);
  }

  changeCategory(category: string | 'all'): void {
    this._categoryFilter.set(category);
  }

  changeGender(gender: GenderFilter): void {
    this._genderFilter.set(gender);
  }

  changeColor(colorCode: string | 'all'): void {
    this._colorFilter.set(colorCode);
  }

  changeSize(size: string | 'all'): void {
    this._sizeFilter.set(size);
  }

  /** Resets all filters to default (sort is kept — it's not a filter) */
  /** Resets all filters to default (sort is kept — it's not a filter) */
  clearFilters(): void {
    this._searchQuery.set('');
    this._categoryFilter.set('all');
    this._genderFilter.set('all');
    this._colorFilter.set('all');
    this._sizeFilter.set('all');
  }
  /** The favorites view: full products, only those the customer hearted */
  readonly favoriteProducts = computed(() =>
    this.publishedProducts().filter(p => this._favorites().has(p.id))
  );
  readonly favoritesCount = computed(() => this._favorites().size);
  isFavorite(productId: string): boolean {
    return this._favorites().has(productId);
  }
  /** Optimistic: the heart changes at once and goes back if the API refuses */
  toggleFavorite(productId: string): void {
    const wasFavorite = this._favorites().has(productId);
    this.setFavorite(productId, !wasFavorite);
    const request = wasFavorite
      ? this.favoritesRepository.remove(productId)
      : this.favoritesRepository.add(productId);
    request.subscribe({
      error: () => this.setFavorite(productId, wasFavorite),
    });
  }

  private setFavorite(productId: string, favorite: boolean): void {
    const next = new Set(this._favorites());
    favorite ? next.add(productId) : next.delete(productId);
    this._favorites.set(next);
  }
  loadProduct(id: string): void {
    // Cache-first so admin-created/edited products resolve too
    const cached = this._products().find(p => p.id === id);
    if (cached) {
      this._selectedProduct.set(cached);
      this._loadingProduct.set(false);
      return;
    }
    this._loadingProduct.set(true);
    this._selectedProduct.set(undefined);
    this.repository.getProductById(id).subscribe({
      next: (product) => {
        this._selectedProduct.set(product);
        this._loadingProduct.set(false);
      },
      error: () => this._loadingProduct.set(false),
    });
  }

  changeSearch(query: string): void {
    this._searchQuery.set(query);
  }

  // ===== Admin commands (role admin, through the API) =====

  readonly adminLoaded = signal(false);
  readonly adminError = signal<string | null>(null);

  /** The admin sees EVERY product (published or not): GET /admin/products.
   *  It replaces the list; the store views keep filtering by published. */
  loadAdminCatalog(): void {
    if (this._loading()) return;
    this._loading.set(true);
    this.adminError.set(null);
    forkJoin({
      products: this.adminRepository.getProducts(),
      colors: this.metadataRepository.getColors().pipe(catchError(() => of([]))),
    }).subscribe({
      next: ({ products, colors }) => {
        this.colorsStore.register(colors);
        this._products.set(products);
        this.adminLoaded.set(true);
        this._loading.set(false);
      },
      error: err => {
        this.adminError.set(messageFrom(err, 'No se pudo cargar el catálogo.'));
        this._loading.set(false);
      },
    });
  }

  /** Create (id null) or edit a product; the API answers with the saved product */
  saveProduct(id: string | null, request: SaveProductRequest, done: Done<Product>): void {
    this.adminRepository.saveProduct(id, request).subscribe({
      next: product => {
        this.upsertProduct(product);
        done(null, product);
      },
      error: err => done(messageFrom(err, 'No se pudo guardar el producto.')),
    });
  }

  /** Publish / hide — optimistic, rolls back if the API refuses */
  togglePublished(id: string, done?: Done<void>): void {
    const product = this._products().find(p => p.id === id);
    if (!product) return;
    const published = !product.published;
    this.replaceProduct(id, p => ({ ...p, published }));
    this.adminRepository.setPublished(id, published).subscribe({
      next: () => done?.(null),
      error: err => {
        this.replaceProduct(id, p => ({ ...p, published: !published }));
        done?.(messageFrom(err, 'No se pudo cambiar la publicación.'));
      },
    });
  }

  /** The API refuses (409) while the product has active orders */
  deleteProduct(id: string, done?: Done<void>): void {
    this.adminRepository.deleteProduct(id).subscribe({
      next: () => {
        this._products.set(this._products().filter(p => p.id !== id));
        done?.(null);
      },
      error: err => done?.(messageFrom(err, 'No se pudo eliminar el producto.')),
    });
  }

  /** After an inventory change: what the store can sell now, per SKU */
  applyAvailableStock(available: Map<string, number>): void {
    this._products.set(
      this._products().map(p => ({
        ...p,
        variants: p.variants.map(v =>
          available.has(v.sku) ? { ...v, totalStock: Math.max(0, available.get(v.sku)!) } : v
        ),
      }))
    );
  }

  private upsertProduct(product: Product): void {
    const exists = this._products().some(p => p.id === product.id);
    this._products.set(
      exists
        ? this._products().map(p => (p.id === product.id ? product : p))
        : [...this._products(), product]
    );
    if (this._selectedProduct()?.id === product.id) this._selectedProduct.set(product);
  }

  private replaceProduct(id: string, change: (p: Product) => Product): void {
    this._products.set(this._products().map(p => (p.id === id ? change(p) : p)));
  }
}
