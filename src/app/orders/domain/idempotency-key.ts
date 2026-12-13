/** A fresh key per attempt: retrying with the same key makes the API return the
 *  order it already created instead of creating a second one (double click, flaky Wi-Fi). */
export function newIdempotencyKey(): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `rs-${random}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
}
