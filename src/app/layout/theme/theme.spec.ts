import { oppositeTheme, parseTheme, revealRadius } from './theme';

describe('theme rules', () => {
  it('only an explicit "light" is light; everything else falls back to dark', () => {
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('dark')).toBe('dark');
    expect(parseTheme(null)).toBe('dark');
    expect(parseTheme('LIGHT')).toBe('dark');
  });

  it('switches to the other appearance', () => {
    expect(oppositeTheme('dark')).toBe('light');
    expect(oppositeTheme('light')).toBe('dark');
  });

  it('the circle reaches the farthest corner of the screen', () => {
    // Button at the top-right corner of a 1000x600 screen → farthest corner is bottom-left
    expect(revealRadius(1000, 0, 1000, 600)).toBeCloseTo(Math.hypot(1000, 600));
    // Centre of the screen → half the diagonal
    expect(revealRadius(500, 300, 1000, 600)).toBeCloseTo(Math.hypot(500, 300));
  });
});
