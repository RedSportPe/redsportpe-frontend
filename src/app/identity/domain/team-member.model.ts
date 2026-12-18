/** An admin account of the online store, as listed on /admin/equipo.
 *  Store cashiers are NOT here: each one belongs to a tienda in Agentes Comerciales. */
export interface TeamMember {
  id: string;
  name: string;
  email: string;
  createdAt: string; // ISO date
  /** Already scanned the QR with Google Authenticator (mandatory for admins) */
  twoFactor: boolean;
}

/** Suggested domain for staff logins (the mailbox itself is created in hPanel). */
export const STAFF_EMAIL_DOMAIN = 'redsportperu.store';
