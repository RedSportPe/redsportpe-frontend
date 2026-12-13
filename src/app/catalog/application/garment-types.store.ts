import { Injectable, inject, signal } from '@angular/core';
import { CatalogMetadataRepository } from '../infrastructure/catalog-metadata.repository';
import { GarmentType, DEFAULT_GARMENT_TYPES, isValidGarmentTypeCode } from '../domain/garment-type.model';

/** Starts with the seed list and merges in the API's table
 *  (GET /api/catalog-metadata/garment-types). Adding a type from the product
 *  form is still in memory (part 4 saves it). */
@Injectable({ providedIn: 'root' })
export class GarmentTypesStore {
  private _types = signal<GarmentType[]>(DEFAULT_GARMENT_TYPES);
  readonly types = this._types.asReadonly();
  private repository = inject(CatalogMetadataRepository);
  private loaded = false;

  /** Reads the API's garment types once; the seed list stays if the API fails */
  load(): void {
    if (this.loaded) return;
    this.loaded = true;
    this.repository.getGarmentTypes().subscribe({
      next: types => {
        if (types.length === 0) return;
        const byCode = new Map(this._types().map(t => [t.code, t]));
        for (const type of types) byCode.set(type.code, type);
        this._types.set([...byCode.values()]);
      },
      error: () => (this.loaded = false),
    });
  }

  /** Returns null on success, or an error message to show the admin */
  addType(code: string, label: string): string | null {
    const normalizedCode = code.trim().toUpperCase();
    const normalizedLabel = label.trim();

    if (!isValidGarmentTypeCode(normalizedCode)) {
      return 'El código debe tener de 1 a 3 letras (ej: CJ).';
    }
    if (!normalizedLabel) {
      return 'Escribe un nombre para el tipo de prenda.';
    }
    if (this._types().some(t => t.code === normalizedCode)) {
      return `El código "${normalizedCode}" ya existe.`;
    }

    this._types.update(list => [...list, { code: normalizedCode, label: normalizedLabel }]);
    return null;
  }
}
