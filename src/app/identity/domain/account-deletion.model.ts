import { isWellFormedTwoFactorCode } from './two-factor.model';

/** GET /users/me/deletion: qué hay que pedirle al cliente para borrar su cuenta. */
export interface AccountDeletionCheck {
  /** 'password' (cuenta con correo) o 'word' (cuenta de Google: escribe BORRAR) */
  confirmWith: 'password' | 'word';
  word: string;
  twoFactor: boolean;
  /** Pedidos esperando pago o confirmación: no impiden borrar, la tienda los termina. */
  ordersInProgress: number;
}

/** Lo que el cliente escribe en el aviso antes de borrar. */
export interface AccountDeletionForm {
  password: string;
  confirmation: string;
  code: string;
}

/** Lo que se le cuenta al cliente antes de borrar, en palabras simples. */
export const ACCOUNT_DELETION_CONSEQUENCES: readonly string[] = [
  'Ya no podrás ver las compras que hiciste en "Mis pedidos".',
  'Perderás todos tus Puntos RedSport. No se pueden recuperar.',
  'Se borrarán tus datos de entrega, tus favoritos y tu carrito.',
  'Ya no podrás entrar con esta cuenta. Para volver a comprar tendrás que crear una cuenta nueva desde cero con tu correo.',
];

/** Aviso extra cuando hay pedidos en curso: se terminan igual, pero sin sumar puntos. */
export function ordersInProgressNotice(count: number): string | null {
  if (count <= 0) return null;
  const pedidos = count === 1 ? 'Tienes 1 pedido en curso' : `Tienes ${count} pedidos en curso`;
  return `${pedidos}. La tienda lo terminará igual, pero no sumará puntos y no podrás seguirlo desde tu cuenta.`;
}

/** El botón "Sí, borrar mi cuenta" se activa solo con todo lo que pide el API. */
export function canSubmitDeletion(
  check: AccountDeletionCheck,
  form: AccountDeletionForm,
): boolean {
  const confirmed =
    check.confirmWith === 'password'
      ? form.password.length > 0
      : form.confirmation.trim().toUpperCase() === check.word.toUpperCase();
  if (!confirmed) return false;
  return !check.twoFactor || isWellFormedTwoFactorCode(form.code);
}

/** Cuerpo de DELETE /users/me: solo lo que corresponde a su tipo de cuenta. */
export function toDeletionRequest(
  check: AccountDeletionCheck,
  form: AccountDeletionForm,
): { password?: string; confirmation?: string; code?: string } {
  return {
    ...(check.confirmWith === 'password'
      ? { password: form.password }
      : { confirmation: form.confirmation.trim() }),
    ...(check.twoFactor ? { code: form.code.trim() } : {}),
  };
}
