import { Injectable, inject, signal, computed, effect, untracked } from '@angular/core';
import { forkJoin, of, catchError } from 'rxjs';
import { CartItem } from '../domain/cart-item.model';
import { CartLine, CartRepository } from '../infrastructure/cart.repository';
import { AuthStore } from '../../identity/application/auth.store';
import { CatalogRepository } from '../../catalog/infrastructure/catalog.repository';
import { PromotionsRepository } from '../../promotions/infrastructure/promotions.repository';
import { Product } from '../../catalog/domain/product.model';
import { Promotion } from '../../promotions/domain/promotion.model';
import { isPromotionActive, promoPrice } from '../../promotions/domain/promotion-rules';

/** Rebuilds cart lines saved in the account with today's catalog data
 *  (name, photo, promo price, stock). Lines whose variant no longer exists are dropped. */
export function restoreCartItems(
  lines: CartLine[],
  products: Product[],
  promotions: Promotion[]
): CartItem[] {
  const items: CartItem[] = [];
  for (const line of lines) {
    const product = products.find(p => p.variants.some(v => v.sku === line.sku));
    const variant = product?.variants.find(v => v.sku === line.sku);
    if (!product || !variant || variant.totalStock <= 0) continue;
    const promo = promotions.find(p => p.productId === product.id && isPromotionActive(p));
    const price = promo ? promoPrice(product.price, promo) : product.price;
    items.push({
      sku: variant.sku,
      productId: product.id,
      name: product.name,
      imageUrl: product.imageUrl,
      size: variant.size,
      color: variant.color,
      catalogPrice: price,
      unitPrice: price,
      quantity: Math.max(1, Math.min(line.quantity, variant.totalStock)),
      maxStock: variant.totalStock,
    });
  }
  return items;
}

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly STORAGE_KEY = 'redsport_cart';
  private authStore = inject(AuthStore);
  private cartRepository = inject(CartRepository);
  private catalogRepository = inject(CatalogRepository);
  private promotionsRepository = inject(PromotionsRepository);

  private _items = signal<CartItem[]>(this.loadFromSession());
  private _drawerOpen = signal(false);
  readonly drawerOpen = this._drawerOpen.asReadonly();
  readonly items = this._items.asReadonly();

  /** Customer whose account cart this one mirrors (null: visitor or staff) */
  private accountOwner: string | null = null;
  /** False while the saved cart is being read, so an empty local cart can't wipe it */
  private accountReady = false;

  constructor() {
    // Survives page reloads; cleared when the tab closes
    effect(() => {
      const items = this._items();
      untracked(() => {
        this.saveToSession(items);
        if (this.accountOwner && this.accountReady) this.pushToAccount(items);
      });
    });

    effect(() => {
      const user = this.authStore.currentUser();
      untracked(() => this.followAccount(user?.role === 'customer' ? user.id : null));
    });
  }

  /** Total units — the navbar badge */
  readonly totalQuantity = computed(() =>
    this._items().reduce((sum, item) => sum + item.quantity, 0)
  );

  /** Cart total in soles */
  readonly totalAmount = computed(() =>
    this._items().reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  );

  readonly isEmpty = computed(() => this._items().length === 0);

  /** Command: add variant to cart. If the SKU is already there, increase quantity. */
  addItem(newItem: Omit<CartItem, 'quantity'>, quantity = 1): void {
    const items = this._items();
    const existing = items.find(i => i.sku === newItem.sku);

    if (existing) {
      this._items.set(
        items.map(i =>
          i.sku === newItem.sku
            ? { ...i, quantity: Math.min(i.quantity + quantity, i.maxStock) }
            : i
        )
      );
    } else {
      this._items.set([...items, { ...newItem, quantity: Math.min(quantity, newItem.maxStock) }]);
    }
  }

  /** Command: change quantity (clamped between 1 and stock) */
  updateQuantity(sku: string, quantity: number): void {
    this._items.set(
      this._items().map(item =>
        item.sku === sku
          ? { ...item, quantity: Math.max(1, Math.min(quantity, item.maxStock)) }
          : item
      )
    );
  }

  /** Command: remove variant from cart */
  removeItem(sku: string): void {
    this._items.set(this._items().filter(item => item.sku !== sku));
  }

  clearCart(): void {
    this._items.set([]);
  }

  toggleDrawer(): void {
    this._drawerOpen.set(!this._drawerOpen());
  }

  closeDrawer(): void {
    this._drawerOpen.set(false);
  }

  /** On sign-in the cart joins the customer's account: what they chose before
   *  signing in is kept; otherwise the cart saved in their account comes back.
   *  On sign-out the cart leaves this screen (it stays saved in the account). */
  private followAccount(customerId: string | null): void {
    if (customerId === this.accountOwner) return;
    const hadOwner = this.accountOwner !== null;
    this.accountOwner = customerId;
    this.accountReady = false;

    if (!customerId) {
      if (hadOwner) this._items.set([]);
      return;
    }

    const local = this._items();
    if (local.length > 0) {
      this.accountReady = true;
      this.pushToAccount(local);
      return;
    }

    this.cartRepository.get().subscribe({
      next: lines => {
        if (this.accountOwner !== customerId) return;
        if (lines.length === 0) {
          this.accountReady = true;
          return;
        }
        forkJoin([
          this.catalogRepository.getPublishedProducts(),
          this.promotionsRepository.getPromotions().pipe(catchError(() => of([] as Promotion[]))),
        ]).subscribe({
          next: ([products, promotions]) => {
            if (this.accountOwner !== customerId) return;
            this.accountReady = true;
            // Only fill an empty cart: anything added meanwhile wins
            if (this._items().length === 0) {
              this._items.set(restoreCartItems(lines, products, promotions));
            } else {
              this.pushToAccount(this._items());
            }
          },
          error: () => {
            if (this.accountOwner === customerId) this.accountReady = true;
          },
        });
      },
      // The saved cart could not be read: keep working with this screen's cart
      error: () => {
        if (this.accountOwner === customerId) this.accountReady = true;
      },
    });
  }

  private pushToAccount(items: CartItem[]): void {
    this.cartRepository
      .replace(items.map(i => ({ sku: i.sku, quantity: i.quantity })))
      .subscribe({ error: () => {} });
  }

  private loadFromSession(): CartItem[] {
    try {
      const raw = sessionStorage.getItem(this.STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private saveToSession(items: CartItem[]): void {
    try {
      sessionStorage.setItem(this.STORAGE_KEY, JSON.stringify(items));
    } catch {
      // storage unavailable — cart works in memory only
    }
  }
}
