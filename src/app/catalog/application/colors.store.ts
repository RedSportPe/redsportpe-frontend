import { Injectable, signal } from '@angular/core';
import { COLOR_LABELS, registerColor } from '../domain/product-filtering';

export interface ColorOption {
  code: string;   // 3 uppercase letters, e.g. 'JAD'
  label: string;  // e.g. 'Jade'
}

const COLOR_CODE_PATTERN = /^[A-Z]{3}$/;

/** The list starts with the seed colors and merges in the API's table
 *  (GET /api/catalog-metadata/colors) when the catalog loads. registerColor
 *  keeps colorLabel() working app-wide for every code.
 *  Adding a color from the product form is still in memory (part 4 saves it). */
@Injectable({ providedIn: 'root' })
export class ColorsStore {
  private _colors = signal<ColorOption[]>(
    Object.entries(COLOR_LABELS).map(([code, label]) => ({ code, label }))
  );
  readonly colors = this._colors.asReadonly();

  /** Merges the API's colors into the list (the API's label wins) */
  register(colors: ColorOption[]): void {
    if (colors.length === 0) return;
    const byCode = new Map(this._colors().map(c => [c.code, c]));
    for (const { code, label } of colors) {
      registerColor(code, label);
      byCode.set(code, { code, label });
    }
    this._colors.set([...byCode.values()]);
  }

  /** Returns null on success, or an error message to show the admin */
  addColor(code: string, label: string): string | null {
    const normalizedCode = code.trim().toUpperCase();
    const normalizedLabel = label.trim();

    if (!COLOR_CODE_PATTERN.test(normalizedCode)) {
      return 'La abreviatura debe tener exactamente 3 letras (ej: JAD).';
    }
    if (!normalizedLabel) {
      return 'Escribe el nombre del color.';
    }
    if (this._colors().some(c => c.code === normalizedCode)) {
      return `La abreviatura "${normalizedCode}" ya existe.`;
    }

    registerColor(normalizedCode, normalizedLabel);
    this._colors.update(list => [...list, { code: normalizedCode, label: normalizedLabel }]);
    return null;
  }
}
