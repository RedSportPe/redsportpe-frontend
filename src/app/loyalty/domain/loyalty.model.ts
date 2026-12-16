/** A customer found at the register, with their data half hidden so the
 *  cashier can confirm who it is without exposing it (Fab*** San***). */
export interface CustomerCard {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

/** The points a counter sale gave, and to whom (reversed = the sale was voided) */
export interface PointsAwarded {
  customer: string;
  points: number;
  reversed: boolean;
}

export type PointsMovementKind = 'OPENING' | 'EARN' | 'REVERSAL' | 'REDEEM' | 'CLOSED';

/** One line of the customer's points book. points is signed; balanceAfter is what was left. */
export interface PointsMovement {
  id: string;
  kind: PointsMovementKind;
  points: number;
  balanceAfter: number;
  channel: 'web' | 'tienda' | null;
  /** Web order code or boleta number */
  reference: string | null;
  storeCode: string | null;
  note: string | null;
  createdAt: string;
}

export interface PointsBook {
  points: number;
  movements: PointsMovement[];
}

/** What the customer reads in Mi cuenta for each movement */
export function movementLabel(m: PointsMovement): string {
  switch (m.kind) {
    case 'OPENING':
      return 'Saldo que tenías';
    case 'EARN':
      return m.channel === 'tienda'
        ? `Compra en tienda${m.storeCode ? ' ' + m.storeCode : ''}${m.reference ? ' · ' + m.reference : ''}`
        : `Compra web${m.reference ? ' · ' + m.reference : ''}`;
    case 'REVERSAL':
      return `Venta anulada${m.reference ? ' · ' + m.reference : ''}`;
    case 'REDEEM':
      return `Canje${m.note ? ' · ' + m.note : ''}`;
    case 'CLOSED':
      return 'Cuenta cerrada';
  }
}

export type CustomerQuery = { by: 'email' | 'phone'; value: string };

/** Same rule as the API: a full email, or a Peruvian cell (9 digits starting
 *  with 9; spaces, dashes and +51 are ignored). null = not searchable yet. */
export function parseCustomerQuery(raw: string): CustomerQuery | null {
  const text = raw.trim();
  if (text.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? { by: 'email', value: text.toLowerCase() } : null;
  }
  let digits = text.replace(/[\s-]/g, '');
  if (digits.startsWith('+51')) digits = digits.slice(3);
  else if (digits.length === 11 && digits.startsWith('51')) digits = digits.slice(2);
  return /^9[0-9]{8}$/.test(digits) ? { by: 'phone', value: digits } : null;
}
