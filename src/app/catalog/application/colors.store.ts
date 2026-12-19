import { Injectable, inject, signal } from '@angular/core';
import { AdminCatalogRepository } from '../infrastructure/admin-catalog.repository';
import { CatalogMetadataRepository } from '../infrastructure/catalog-metadata.repository';
import { messageFrom } from '../../identity/infrastructure/auth.repository';
import { COLOR_LABELS, registerColor } from '../domain/product-filtering';
import { colorHex, registerColorHex } from '../domain/product-colors';

export interface ColorOption {
  code: string;   // 3 uppercase letters, e.g. 'JAD'
  label: string;  // e.g. 'Jade'
  hex: string;    // tone of its dot, e.g. '#00A86B'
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
  private metadataRepository = inject(CatalogMetadataRepository);
  private loaded = false;
  private _colors = signal<ColorOption[]>(
    Object.entries(COLOR_LABELS).map(([code, label]) => ({ code, label, hex: colorHex(code) }))
  );
  readonly colors = this._colors.asReadonly();

  /** Reads the API's colors once, for pages that open without the catalog
   *  (the admin product form): the photo colors (VIN, AZM…) need their names */
  load(): void {
    if (this.loaded) return;
    this.loaded = true;
    this.metadataRepository.getColors().subscribe({
      next: colors => this.register(colors),
      error: () => (this.loaded = false),
    });
  }

  /** Merges the API's colors into the list (the API's label wins) */
  register(colors: { code: string; label: string; hex?: string | null }[]): void {
    if (colors.length === 0) return;
    const byCode = new Map(this._colors().map(c => [c.code, c]));
    for (const { code, label, hex } of colors) {
      registerColor(code, label);
      registerColorHex(code, hex);
      byCode.set(code, { code, label, hex: colorHex(code) });
    }
    this._colors.set([...byCode.values()]);
  }

  /** Returns null when the color is valid (shown at once), or a message for the admin.
   *  `saved` tells whether the API kept it; on failure the color is taken back. */
  addColor(
    code: string,
    label: string,
    saved?: (error: string | null) => void,
    hex?: string,
  ): string | null {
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
    registerColorHex(normalizedCode, hex);
    this._colors.update(list => [
      ...list,
      { code: normalizedCode, label: normalizedLabel, hex: colorHex(normalizedCode) },
    ]);
    this.adminRepository.saveColor(normalizedCode, normalizedLabel, hex).subscribe({
      next: () => saved?.(null),
      error: err => {
        this._colors.update(list => list.filter(c => c.code !== normalizedCode));
        saved?.(messageFrom(err, `No se pudo guardar el color "${normalizedLabel}".`));
      },
    });
    return null;
  }
}
