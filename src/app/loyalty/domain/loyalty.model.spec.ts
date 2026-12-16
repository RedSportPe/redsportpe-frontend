import { movementLabel, parseCustomerQuery, PointsMovement } from './loyalty.model';

describe('Puntos RedSport', () => {
  it('busca por correo completo o por celular peruano', () => {
    expect(parseCustomerQuery(' Fabian@Gmail.com ')).toEqual({ by: 'email', value: 'fabian@gmail.com' });
    expect(parseCustomerQuery('+51 987 654 321')).toEqual({ by: 'phone', value: '987654321' });
    expect(parseCustomerQuery('987-654-321')).toEqual({ by: 'phone', value: '987654321' });
    expect(parseCustomerQuery('fabian@')).toBeNull();
    expect(parseCustomerQuery('12345')).toBeNull();
    expect(parseCustomerQuery('887654321')).toBeNull();
  });

  it('dice de dónde salió cada movimiento', () => {
    const base: PointsMovement = {
      id: '1', kind: 'EARN', points: 84.9, balanceAfter: 95.4, channel: 'tienda',
      reference: 'B001-00000001', storeCode: 'T1', note: null, createdAt: '2026-12-16T20:00:00Z',
    };
    expect(movementLabel(base)).toBe('Compra en tienda T1 · B001-00000001');
    expect(movementLabel({ ...base, channel: 'web', reference: 'RS-AB12' })).toBe('Compra web · RS-AB12');
    expect(movementLabel({ ...base, kind: 'REVERSAL' })).toBe('Venta anulada · B001-00000001');
    expect(movementLabel({ ...base, kind: 'OPENING' })).toBe('Saldo que tenías');
  });
});
