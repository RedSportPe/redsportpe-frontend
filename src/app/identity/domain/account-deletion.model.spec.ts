import {
  AccountDeletionCheck,
  canSubmitDeletion,
  ordersInProgressNotice,
  toDeletionRequest,
} from './account-deletion.model';

const withPassword: AccountDeletionCheck = {
  confirmWith: 'password',
  word: 'BORRAR',
  twoFactor: false,
  ordersInProgress: 0,
};
const empty = { password: '', confirmation: '', code: '' };

describe('borrar cuenta', () => {
  it('con correo pide la contraseña', () => {
    expect(canSubmitDeletion(withPassword, empty)).toBe(false);
    expect(canSubmitDeletion(withPassword, { ...empty, password: 'clave1234' })).toBe(true);
    expect(toDeletionRequest(withPassword, { ...empty, password: 'clave1234' })).toEqual({
      password: 'clave1234',
    });
  });

  it('con Google pide escribir BORRAR (sin importar mayúsculas)', () => {
    const google = { ...withPassword, confirmWith: 'word' as const };
    expect(canSubmitDeletion(google, { ...empty, confirmation: 'borra' })).toBe(false);
    expect(canSubmitDeletion(google, { ...empty, confirmation: ' borrar ' })).toBe(true);
    expect(toDeletionRequest(google, { ...empty, confirmation: ' borrar ' })).toEqual({
      confirmation: 'borrar',
    });
  });

  it('con verificación en dos pasos también pide el código', () => {
    const twoFactor = { ...withPassword, twoFactor: true };
    const form = { ...empty, password: 'clave1234' };
    expect(canSubmitDeletion(twoFactor, form)).toBe(false);
    expect(canSubmitDeletion(twoFactor, { ...form, code: '123 456' })).toBe(true);
    expect(toDeletionRequest(twoFactor, { ...form, code: ' 123456 ' })).toEqual({
      password: 'clave1234',
      code: '123456',
    });
  });

  it('un pedido en curso no impide borrar, solo avisa', () => {
    const busy = { ...withPassword, ordersInProgress: 2 };
    expect(canSubmitDeletion(busy, { ...empty, password: 'clave1234' })).toBe(true);
    expect(ordersInProgressNotice(0)).toBeNull();
    expect(ordersInProgressNotice(1)).toContain('Tienes 1 pedido en curso');
    expect(ordersInProgressNotice(2)).toContain('Tienes 2 pedidos en curso');
  });
});
