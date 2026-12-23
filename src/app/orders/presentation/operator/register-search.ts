import { computed, Signal, signal } from '@angular/core';
import { Product } from '../../../catalog/domain/product.model';
import { isValidSku } from '../../../catalog/domain/sku.value-object';
import {
  REGISTER_SEARCH_LIMIT,
  REGISTER_SEARCH_MIN_CHARS,
  RegisterMatch,
  searchRegister,
} from '../../domain/register-search';

/** State of the caja's search drop-down, shared by Caja and Consultar precio
 *  (same idea as ScanDetector): what was typed, the matches, which row the
 *  arrows point at and whether the list is open. A complete valid SKU never
 *  opens the list — that is a scan, and it goes straight in. */
export class RegisterSearch {
  readonly query = signal('');
  readonly activeIndex = signal(-1);
  private readonly dismissed = signal(false);

  readonly allMatches: Signal<RegisterMatch[]>;
  readonly matches = computed(() => this.allMatches().slice(0, REGISTER_SEARCH_LIMIT));
  readonly open = computed(() => {
    const text = this.query().trim();
    return !this.dismissed()
      && text.length >= REGISTER_SEARCH_MIN_CHARS
      && !isValidSku(text.toUpperCase());
  });

  constructor(products: Signal<Product[]>, storeCode: Signal<string | null | undefined>) {
    this.allMatches = computed(() => searchRegister(products(), this.query(), storeCode()));
  }

  /** Every keystroke: a new search, the arrows start again from the box */
  type(value: string): void {
    this.query.set(value);
    this.activeIndex.set(-1);
    this.dismissed.set(false);
  }

  /** ↑ / ↓ move through the rows (wrapping); the first ↓ opens a closed list */
  move(delta: 1 | -1): void {
    if (this.dismissed()) this.dismissed.set(false);
    const count = this.matches().length;
    if (count === 0) return;
    const current = this.activeIndex();
    const next = current < 0 ? (delta === 1 ? 0 : count - 1) : (current + delta + count) % count;
    this.activeIndex.set(next);
  }

  /** The row the arrows point at, if the list is open */
  active(): RegisterMatch | null {
    return this.open() ? this.matches()[this.activeIndex()] ?? null : null;
  }

  close(): void {
    this.dismissed.set(true);
    this.activeIndex.set(-1);
  }

  clear(): void {
    this.query.set('');
    this.activeIndex.set(-1);
    this.dismissed.set(false);
  }
}
