import { canChangePassword, canSaveName, passwordChangeChecks } from './account-changes';

describe('cambiar el nombre en Mi cuenta', () => {
  it('saves a real, different name', () => {
    expect(canSaveName('Sebastian Sandoval', 'Sebastián Sandoval')).toBe(true);
  });

  it('does not save a blank or unchanged name', () => {
    expect(canSaveName('Ana', '   ')).toBe(false);
    expect(canSaveName('Ana', ' Ana ')).toBe(false);
  });

  it('does not save a name longer than 120 characters', () => {
    expect(canSaveName('Ana', 'x'.repeat(121))).toBe(false);
  });
});

describe('cambiar la contraseña en Mi cuenta', () => {
  it('starts without the "coinciden" line until the second field is typed', () => {
    const labels = passwordChangeChecks('', '', '').map(check => check.label);
    expect(labels).toEqual(['Entre 8 y 72 caracteres', 'Distinta de la actual']);
  });

  it('marks each rule as the customer types', () => {
    const checks = passwordChangeChecks('vieja123', 'nueva123', 'nueva12');
    expect(checks.map(check => check.ok)).toEqual([true, true, false]);
  });

  it('flags a new password equal to the current one', () => {
    expect(passwordChangeChecks('mismaClave', 'mismaClave', '')[1].ok).toBe(false);
  });

  it('lets the change go only when everything is right', () => {
    expect(canChangePassword('vieja123', 'nueva123', 'nueva123')).toBe(true);
    expect(canChangePassword('', 'nueva123', 'nueva123')).toBe(false);
    expect(canChangePassword('vieja123', 'corta', 'corta')).toBe(false);
    expect(canChangePassword('vieja123', 'nueva123', '')).toBe(false);
    expect(canChangePassword('vieja123', 'x'.repeat(73), 'x'.repeat(73))).toBe(false);
  });
});
