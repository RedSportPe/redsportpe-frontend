import { ApplicationRef, DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { THEME_STORAGE_KEY, Theme, oppositeTheme, parseTheme, revealRadius } from './theme';

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => unknown;
};

/**
 * Light / dark appearance of the customer store.
 * The choice lives in localStorage and in <html data-theme>; the light tokens in
 * styles.scss only apply inside .rs-store, so admin and caja keep their dark look.
 * toggle() grows the new appearance as a circle from the button (View Transitions);
 * without browser support or with "reduce motion" it switches instantly.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT) as ViewTransitionDocument;
  private readonly appRef = inject(ApplicationRef);
  private readonly _theme = signal<Theme>(parseTheme(this.readStored()));

  readonly theme = this._theme.asReadonly();
  readonly isDark = computed(() => this._theme() === 'dark');

  constructor() {
    this.doc.documentElement.dataset['theme'] = this._theme();
  }

  /** origin = where the click happened (viewport px); the circle grows from there. */
  toggle(origin?: { x: number; y: number }): void {
    const next = oppositeTheme(this._theme());
    const win = this.doc.defaultView;
    const reduceMotion = win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    if (!origin || !win || reduceMotion || typeof this.doc.startViewTransition !== 'function') {
      this.apply(next);
      return;
    }

    const root = this.doc.documentElement;
    root.style.setProperty('--rs-theme-x', `${origin.x}px`);
    root.style.setProperty('--rs-theme-y', `${origin.y}px`);
    root.style.setProperty(
      '--rs-theme-r',
      `${revealRadius(origin.x, origin.y, win.innerWidth, win.innerHeight)}px`,
    );
    this.doc.startViewTransition.call(this.doc, () => {
      this.apply(next);
      // Render now so the new icon (sun / moon) is already inside the growing circle
      try {
        this.appRef.tick();
      } catch {
        // A render already in progress will pick the change up
      }
    });
  }

  private apply(theme: Theme): void {
    this._theme.set(theme);
    this.doc.documentElement.dataset['theme'] = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Private mode or storage disabled: the choice just isn't remembered
    }
  }

  private readStored(): string | null {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      return null;
    }
  }
}
