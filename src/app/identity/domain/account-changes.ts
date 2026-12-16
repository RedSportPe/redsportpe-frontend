import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from './credentials-rules';

/** Longest name the account accepts (same limit as the input). */
export const MAX_NAME_LENGTH = 120;

/** Business rule: a new name can be saved when it is not blank and actually changed. */
export function canSaveName(currentName: string, draft: string): boolean {
  const name = draft.trim();
  return name.length > 0 && name.length <= MAX_NAME_LENGTH && name !== currentName.trim();
}

/** One live hint under the password fields in Mi cuenta. */
export interface PasswordCheck {
  label: string;
  ok: boolean;
}

/**
 * The live checklist shown while the customer types a new password.
 * "Coinciden" only appears once the second field has something, so an
 * empty form doesn't start with a red line.
 */
export function passwordChangeChecks(current: string, next: string, repeat: string): PasswordCheck[] {
  const checks: PasswordCheck[] = [
    {
      label: `Entre ${MIN_PASSWORD_LENGTH} y ${MAX_PASSWORD_LENGTH} caracteres`,
      ok: next.length >= MIN_PASSWORD_LENGTH && next.length <= MAX_PASSWORD_LENGTH,
    },
    { label: 'Distinta de la actual', ok: next !== '' && next !== current },
  ];
  if (repeat !== '') {
    checks.push({ label: 'Las dos nuevas coinciden', ok: next === repeat });
  }
  return checks;
}

/** Business rule: the change can be sent when the current one is typed and every check passes. */
export function canChangePassword(current: string, next: string, repeat: string): boolean {
  return (
    current !== '' &&
    repeat !== '' &&
    passwordChangeChecks(current, next, repeat).every(check => check.ok)
  );
}
