import { Injectable, inject, signal } from '@angular/core';
import { AdminCatalogRepository } from '../infrastructure/admin-catalog.repository';
import { messageFrom } from '../../identity/infrastructure/auth.repository';
import { COLOR_LABELS, registerColor } from '../domain/product-filtering';

export interface ColorOption {
  code: string;   // 3 uppercase letters, e.g. 'JAD'
  label: string;  // e.g. 'Jade'
}

const COLOR_CODE_PATTERN = /^[A-Z]{3}$/;

/** The list starts with the seed colors and merges in the API's table
 *  (GET /api/catalog-metadata/colors) when the catalog loads. registerColor
 *  keeps colorLabel() working app-wide for every code.
 *  A color the admin adds from the product form is saved in the API
 *  (PUT /admin/catalog-metadata/colors/:code) and taken back if that fails. */
@Injectable({ providedIn: 'root' })
export class ColorsStore {
  private adminRepository = inject(AdminCatalogRepository);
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

  /** Returns null when the color is valid (shown at once), or a message for the admin.
   *  `saved` tells whether the API kept it; on failure the color is taken back. */
  addColor(code: string, label: string, saved?: (error: string | null) => void): string | null {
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
    this.adminRepository.saveColor(normalizedCode, normalizedLabel).subscribe({
      next: () => saved?.(null),
      error: err => {
        this._colors.update(list => list.filter(c => c.code !== normalizedCode));
        saved?.(messageFrom(err, `No se pudo guardar el color "${normalizedLabel}".`));
      },
    });
    return null;
  }
}
