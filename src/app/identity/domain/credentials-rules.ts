/** Minimal client-side rules; the backend will be the real authority. */
export const MIN_PASSWORD_LENGTH = 8;
/** Same ceiling as the API (bcrypt reads at most 72 bytes). */
export const MAX_PASSWORD_LENGTH = 72;

export function isValidEmail(email: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
}

export function isValidPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}

/** Business rule: the email link carries a 43-character token (same check as the API). */
export function isWellFormedResetToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}
