import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { CartStore } from '../../../application/cart.store';
import { OrdersStore } from '../../../application/orders.store';
import { AuthStore } from '../../../../identity/application/auth.store';
import { colorLabel } from '../../../../catalog/domain/product-filtering';
import { isQrExpired } from '../../../domain/delivery-rules';
import { Order } from '../../../domain/order.model';

@Component({
  selector: 'app-cart-page',
  imports: [RouterLink, CurrencyPipe, DatePipe],
  templateUrl: './cart-page.html',
  styleUrl: './cart-page.scss',
})
export class CartPage {
  readonly store = inject(CartStore);
  readonly ordersStore = inject(OrdersStore);
  readonly authStore = inject(AuthStore);
  private router = inject(Router);

  readonly colorLabel = colorLabel;

  onQuantityChange(sku: string, event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (!isNaN(value)) this.store.updateQuantity(sku, value);
  }

  /** Buying needs an account (points, orders); the modal overlays right here */
  goToCheckout(): void {
    if (!this.authStore.isAuthenticated()) {
      this.authStore.openModal('login');
      return;
    }
    this.router.navigate(['/checkout']);
  }

  readonly pendingError = signal<string | null>(null);
  readonly deleting = signal<string | null>(null);

  /** An order whose 8 hours passed (the API may not have marked it yet) */
  isExpired(order: Order): boolean {
    return order.status === 'EXPIRED';
  }

  /**
   * Pasó el plazo pero el API no lo venció: el cliente ya informó su pago y la
   * tienda lo está revisando (esos pedidos no vencen).
   */
  isWaitingReview(order: Order): boolean {
    return order.status !== 'EXPIRED' && isQrExpired(order.qrExpiresAt);
  }

  /** The payment screen shows the QR, or offers a new one if it expired */
  payPendingOrder(orderId: string): void {
    this.router.navigate(['/carrito/pago', orderId]);
  }

  /** Gives up on an unpaid order: the API frees the stock it was holding */
  deletePendingOrder(orderId: string): void {
    if (this.deleting()) return;
    this.deleting.set(orderId);
    this.pendingError.set(null);
    this.ordersStore.deleteUnpaidOrder(orderId, error => {
      this.deleting.set(null);
      if (error) this.pendingError.set(error);
    });
  }
}
