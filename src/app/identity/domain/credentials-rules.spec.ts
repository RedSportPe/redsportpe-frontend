import { isWellFormedResetToken } from './credentials-rules';

describe('enlace para crear una nueva contraseña', () => {
  it('accepts the 43-character token the API emails', () => {
    expect(isWellFormedResetToken('a'.repeat(40) + '_-9')).toBe(true);
  });

  it('rejects a cut or tampered link', () => {
    expect(isWellFormedResetToken('')).toBe(false);
    expect(isWellFormedResetToken('a'.repeat(42))).toBe(false);
    expect(isWellFormedResetToken('a'.repeat(42) + '=')).toBe(false);
  });
});
