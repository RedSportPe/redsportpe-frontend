import { SAVE_VIBRATION_MS, vibrateOnSave } from './haptics';

describe('vibrateOnSave', () => {
  it('buzzes once when the browser can vibrate', () => {
    const calls: unknown[] = [];
    const nav = { vibrate: ((p: VibratePattern) => { calls.push(p); return true; }) as Navigator['vibrate'] };
    expect(vibrateOnSave(nav)).toBe(true);
    expect(calls).toEqual([SAVE_VIBRATION_MS]);
  });

  it('does nothing where vibration does not exist (iPhone, PC)', () => {
    expect(vibrateOnSave({} as Pick<Navigator, 'vibrate'>)).toBe(false);
    expect(vibrateOnSave(undefined)).toBe(false);
  });

  it('never breaks the save if the browser throws', () => {
    const nav = { vibrate: () => { throw new Error('blocked'); } };
    expect(vibrateOnSave(nav as unknown as Pick<Navigator, 'vibrate'>)).toBe(false);
  });
});
