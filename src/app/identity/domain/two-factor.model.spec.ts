import { isAppCode, isWellFormedTwoFactorCode } from './two-factor.model';

describe('two-factor rules', () => {
  it('accepts the 6-digit app code, with or without spaces', () => {
    expect(isWellFormedTwoFactorCode('123456')).toBe(true);
    expect(isWellFormedTwoFactorCode('123 456')).toBe(true);
    expect(isAppCode('123 456')).toBe(true);
  });

  it('accepts a backup code, with or without the dash', () => {
    expect(isWellFormedTwoFactorCode('abcd-2345')).toBe(true);
    expect(isWellFormedTwoFactorCode('ABCD2345')).toBe(true);
    expect(isAppCode('ABCD-2345')).toBe(false);
  });

  it('rejects anything else', () => {
    expect(isWellFormedTwoFactorCode('12345')).toBe(false);
    expect(isWellFormedTwoFactorCode('')).toBe(false);
    expect(isWellFormedTwoFactorCode('ABC-12345')).toBe(false);
  });
});
