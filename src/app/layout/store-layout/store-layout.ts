import { Component, HostListener, inject, signal } from '@angular/core';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CartStore } from '../../orders/application/cart.store';
import { CartDrawer } from '../../orders/presentation/components/cart-drawer/cart-drawer';
import { AuthStore } from '../../identity/application/auth.store';
import { AuthModal } from '../../identity/presentation/components/auth-modal/auth-modal';
import { ThemeService } from '../theme/theme.service';
import { COMPANY } from '../../core/company-info';
import { ONLINE_SALES_OPEN } from '../../orders/domain/online-sales';
import { UnderConstructionDialog } from '../../orders/presentation/components/under-construction-dialog/under-construction-dialog';

@Component({
  selector: 'app-store-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CartDrawer, AuthModal, UnderConstructionDialog],
  templateUrl: './store-layout.html',
  styleUrl: './store-layout.scss',
})
export class StoreLayout {
  readonly cartStore = inject(CartStore);
  readonly authStore = inject(AuthStore);
  readonly themeService = inject(ThemeService);
  private router = inject(Router);

  readonly company = COMPANY;
  /** Cart and payment are hidden until online sales open */
  readonly onlineSalesOpen = ONLINE_SALES_OPEN;
  readonly year = new Date().getFullYear();

  /** True once the page is scrolled: the header gets a shadow */
  readonly scrolled = signal(false);

  @HostListener('window:scroll')
  onWindowScroll(): void {
    this.scrolled.set(window.scrollY > 8);
  }

  /** Mobile menu (hamburger) */
  readonly menuOpen = signal(false);

  toggleMenu(): void {
    this.menuOpen.update(open => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  onThemeClick(event: MouseEvent): void {
    const button = event.currentTarget as HTMLElement | null;
    const rect = button?.getBoundingClientRect();
    // The new appearance grows as a circle from the centre of the button
    this.themeService.toggle(
      rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined,
    );
  }

  onAccountClick(): void {
    this.closeMenu();
    if (this.authStore.isAuthenticated()) {
      this.router.navigate(['/cuenta']);
    } else {
      this.authStore.openModal('login');
    }
  }

  onCartClick(): void {
    this.closeMenu();
    if (window.innerWidth <= 768) {
      // Mobile: full cart page
      this.router.navigate(['/carrito']);
    } else {
      // Desktop: toggle the drawer
      this.cartStore.toggleDrawer();
    }
  }
}
