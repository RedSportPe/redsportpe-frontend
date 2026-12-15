import { exceedsDiscountCap, maxDiscountAllowed, parseDiscountCap } from './discount-cap';

describe('tope del regateo', () => {
  it('allows exactly the cap and refuses one céntimo more', () => {
    expect(exceedsDiscountCap(100, 90, 10)).toBe(false);
    expect(exceedsDiscountCap(100, 89.99, 10)).toBe(true);
  });

  it('never blocks without a cap', () => {
    expect(exceedsDiscountCap(100, 10, null)).toBe(false);
    expect(maxDiscountAllowed(100, null)).toBeNull();
  });

  it('a cap of 0 forbids any discount', () => {
    expect(exceedsDiscountCap(50, 49.9, 0)).toBe(true);
    expect(exceedsDiscountCap(50, 50, 0)).toBe(false);
  });

  it('shows the most the caja may take off', () => {
    expect(maxDiscountAllowed(179.8, 10)).toBe(17.98);
  });

  it('reads the admin form field', () => {
    expect(parseDiscountCap('')).toBeNull();
    expect(parseDiscountCap(' 15 ')).toBe(15);
    expect(parseDiscountCap('0')).toBe(0);
    expect(parseDiscountCap('101')).toBe('invalid');
    expect(parseDiscountCap('7.5')).toBe('invalid');
    expect(parseDiscountCap('-3')).toBe('invalid');
  });
});
