import { Component, inject, computed, signal, OnInit } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { CounterSalesStore } from '../../../application/counter-sales.store';
import { Order } from '../../../domain/order.model';
import { canVoid, isVoided } from '../../../domain/counter-sale-void';
import { localDay } from '../../../domain/order-filter';
import { cashClosing } from '../../../domain/cash-closing';
import { canGivePoints } from '../../../domain/counter-sale-points';
import { PointsCustomerPicker } from '../../../../loyalty/presentation/components/points-customer-picker/points-customer-picker';
import { CustomerCard } from '../../../../loyalty/domain/loyalty.model';

@Component({
  selector: 'app-operator-sales-page',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, PointsCustomerPicker],
  templateUrl: './operator-sales-page.html',
  styleUrl: './operator-sales-page.scss',
})
export class OperatorSalesPage implements OnInit {
  readonly store = inject(CounterSalesStore);

  // Filters: date interval (inclusive) + customer name + scannable code
  readonly dateFrom = signal('');      // 'YYYY-MM-DD' or '' = no lower bound
  readonly dateTo = signal('');        // 'YYYY-MM-DD' or '' = no upper bound
  readonly customerQuery = signal('');
  /** Scan the boleta's barcode (B001-00000001) or a garment's SKU here —
   *  matches boleta number, venta code AND item SKUs */
  readonly codeQuery = signal('');

  /** Every sale of this tienda's register (from the API), before filtering */
  private allSales = computed(() => this.store.sales().filter(order => !!order.paidAt));

  ngOnInit(): void {
    this.store.load();
  }

  /** The filtered view: date interval → customer name → boleta/SKU code */
  readonly sales = computed(() => {
    const from = this.dateFrom();
    const to = this.dateTo();
    const query = this.customerQuery().trim().toLowerCase();
    const code = this.codeQuery().trim().toUpperCase();

    return this.allSales().filter(sale => {
      // Compare in LOCAL dates: paidAt is stored in UTC, and an evening sale
      // in Peru already belongs to the next UTC day
      const day = localDay(sale.paidAt ?? sale.createdAt);
      if (from && day < from) return false;
      if (to && day > to) return false;
      if (query && !sale.shipping.fullName.toLowerCase().includes(query)) return false;
      if (code) {
        const matchesBoleta = sale.boletaNumber?.toUpperCase().includes(code);
        const matchesVenta = sale.code.toUpperCase().includes(code);
        const matchesSku = sale.items.some(item => item.sku.toUpperCase().includes(code));
        if (!matchesBoleta && !matchesVenta && !matchesSku) return false;
      }
      return true;
    });
  });

  readonly allCount = computed(() => this.allSales().length);

  readonly hasActiveFilters = computed(
    () =>
      this.dateFrom() !== '' ||
      this.dateTo() !== '' ||
      this.customerQuery().trim() !== '' ||
      this.codeQuery().trim() !== ''
  );

  /** Cierre de caja for the CURRENT filter: cash in the drawer, QR, voided apart */
  readonly closing = computed(() => cashClosing(this.sales()));

  /** Today's closing in one click: Desde = Hasta = today */
  showToday(): void {
    const today = localDay(new Date().toISOString());
    this.dateFrom.set(today);
    this.dateTo.set(today);
  }

  // Anular: one sale at a time, with its reason typed inline
  readonly voidingId = signal<string | null>(null);
  readonly voidReason = signal('');
  readonly voidError = signal<string | null>(null);
  readonly voidBusy = signal(false);

  readonly isVoided = isVoided;
  canVoid(sale: Order): boolean {
    return canVoid(sale);
  }

  startVoid(sale: Order): void {
    this.pointsId.set(null);
    this.voidingId.set(sale.id);
    this.voidReason.set('');
    this.voidError.set(null);
  }

  cancelVoid(): void {
    this.voidingId.set(null);
    this.voidError.set(null);
  }

  onVoidReason(event: Event): void {
    this.voidReason.set((event.target as HTMLInputElement).value);
  }

  confirmVoid(sale: Order): void {
    const reason = this.voidReason().trim();
    if (reason.length < 3) {
      this.voidError.set('Indica el motivo de la anulación.');
      return;
    }
    this.voidBusy.set(true);
    this.store.voidSale(sale.id, reason, error => {
      this.voidBusy.set(false);
      if (error) {
        this.voidError.set(error);
        return;
      }
      this.voidingId.set(null);
    });
  }

  // Dar puntos: the cashier forgot to pick the customer at checkout (today only)
  readonly pointsId = signal<string | null>(null);
  readonly pointsCustomer = signal<CustomerCard | null>(null);
  readonly pointsError = signal<string | null>(null);
  readonly pointsBusy = signal(false);

  canGivePoints(sale: Order): boolean {
    return canGivePoints(sale, false);
  }

  startPoints(sale: Order): void {
    this.voidingId.set(null);
    this.pointsId.set(sale.id);
    this.pointsCustomer.set(null);
    this.pointsError.set(null);
  }

  cancelPoints(): void {
    this.pointsId.set(null);
    this.pointsError.set(null);
  }

  confirmPoints(sale: Order): void {
    const customer = this.pointsCustomer();
    if (!customer) {
      this.pointsError.set('Busca y elige al cliente primero.');
      return;
    }
    this.pointsBusy.set(true);
    this.store.givePoints(sale.id, customer.id, error => {
      this.pointsBusy.set(false);
      if (error) {
        this.pointsError.set(error);
        return;
      }
      this.pointsId.set(null);
    });
  }

  onFilter(field: 'dateFrom' | 'dateTo' | 'customerQuery' | 'codeQuery', event: Event): void {
    this[field].set((event.target as HTMLInputElement).value);
  }

  clearFilters(): void {
    this.dateFrom.set('');
    this.dateTo.set('');
    this.customerQuery.set('');
    this.codeQuery.set('');
  }

  itemsCount(sale: Order): number {
    return sale.items.reduce((sum, item) => sum + item.quantity, 0);
  }
}
