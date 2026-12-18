import { DeliveryInfo } from './delivery-info.model';

export type AuthProvider = 'email' | 'google';

/** Business rule: only 'admin' users can enter /admin/*. The 'operator' is the
 *  in-store cashier: shops like a customer but confirms sales directly (cash or
 *  instant QR). Roles are assigned internally (never self-service); the backend
 *  will be the real authority. */
export type UserRole = 'customer' | 'admin' | 'operator';

export interface User {
  id: string;
  name: string;
  email: string;
  provider: AuthProvider;
  role: UserRole;
  /** RedSport points balance — earned at checkout (1 sol = 1 point) */
  points: number;
  createdAt: string;   // ISO date — "miembro desde"
  /** Saved on the first checkout; editable from "Mi cuenta" */
  deliveryInfo?: DeliveryInfo;
  /** Operators only: which tienda (commercial agent) runs their register */
  storeCode?: string;
}

/** Business rule: staff land on their own panel after signing in
 *  (admin → /admin, store cashier → /operador); customers stay in the store. */
export function panelHomeFor(role: UserRole): string | null {
  if (role === 'admin') return '/admin';
  if (role === 'operator') return '/operador';
  return null;
}

/** Staff accounts (admin and store cashier) don't shop: no points or delivery data. */
export function isStaff(role: UserRole): boolean {
  return role === 'admin' || role === 'operator';
}
