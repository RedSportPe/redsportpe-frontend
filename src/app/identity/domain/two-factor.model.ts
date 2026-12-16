import { User } from './user.model';

/** Lo que el API entrega para escanear con Google Authenticator. */
export interface TwoFactorSetup {
  /** Clave para escribirla a mano si la cámara no lee el QR (en grupos de 4) */
  manualKey: string;
  otpauthUrl: string;
  /** Imagen del QR como data URL (PNG) */
  qrImage: string;
}

/** GET /users/me/two-factor */
export interface TwoFactorStatus {
  enabled: boolean;
  /** Administradoras: obligatoria, no se puede apagar */
  required: boolean;
  /** false en cuentas de Google: la verificación la hace Google */
  available: boolean;
  enabledAt: string | null;
  recoveryCodesLeft: number;
}

/** Login: o entra directo o pide el segundo paso. */
export type SignInResult =
  | { kind: 'session'; user: User }
  | {
      kind: 'two-factor';
      /** 'required' = ya la tiene, pide el código; 'setup' = admin sin activar aún */
      status: 'required' | 'setup';
      challengeToken: string;
      email: string;
    };

/** Business rule: 6 digits from the app, or a backup code like ABCD-2345. */
export function isWellFormedTwoFactorCode(code: string): boolean {
  const clean = code.replace(/\s+/g, '').toUpperCase();
  return /^\d{6}$/.test(clean) || /^[A-Z0-9]{4}-?[A-Z0-9]{4}$/.test(clean);
}

/** Business rule: only the app's 6-digit code (activating needs the app working). */
export function isAppCode(code: string): boolean {
  return /^\d{6}$/.test(code.replace(/\s+/g, ''));
}
