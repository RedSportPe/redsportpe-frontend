/** Short buzz when a "Guardar cambios" button is pressed (phones that support it). */
export const SAVE_VIBRATION_MS = 40;

/**
 * Vibrates the phone for a moment. Android browsers support it; iPhone
 * Safari and desktops don't have navigator.vibrate, so nothing happens there.
 */
export function vibrateOnSave(nav: Pick<Navigator, 'vibrate'> | undefined = globalThis.navigator): boolean {
  if (!nav || typeof nav.vibrate !== 'function') return false;
  try {
    return nav.vibrate(SAVE_VIBRATION_MS);
  } catch {
    return false;
  }
}
