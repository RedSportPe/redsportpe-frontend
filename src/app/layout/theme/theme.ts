/** Appearance of the customer store. Dark is RedSport's default look. */
export type Theme = 'dark' | 'light';

/** localStorage key that remembers the customer's choice (also read by index.html). */
export const THEME_STORAGE_KEY = 'redsport_theme';

/** Anything that is not exactly 'light' (missing, old or tampered value) means dark. */
export function parseTheme(value: string | null | undefined): Theme {
  return value === 'light' ? 'light' : 'dark';
}

export function oppositeTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}

/** Radius that lets a circle centred at (x, y) cover the whole viewport. */
export function revealRadius(x: number, y: number, width: number, height: number): number {
  return Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
}
