import { Component, inject, OnInit, signal, computed, effect, untracked } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, concatMap, finalize, from, of } from 'rxjs';
import { CatalogStore } from '../../../application/catalog.store';
import { GarmentTypesStore } from '../../../application/garment-types.store';
import { ColorsStore } from '../../../application/colors.store';
import { Product, Variant } from '../../../domain/product.model';
import { BRAND_CODES } from '../../../domain/sku.value-object';
import { AgentsStore } from '../../../../identity/application/agents.store';
import { splitProductCode } from '../../../domain/garment-type.model';
import { colorLabel, sizeLabel } from '../../../domain/product-filtering';
import { colorHex } from '../../../domain/product-colors';
import {
  Gender,
  GENDER_OPTIONS,
  StockRow,
  categoryForGarmentType,
  cellKey,
  existingByCell,
  genderLabel,
  gridVariants,
  isGridValid,
  sizeChoices,
  stockRows,
} from '../../../domain/stock-grid';
import { UnsavedChangesAware } from '../../../../layout/unsaved-changes.guard';
import { vibrateOnSave } from '../../../../core/haptics';
import { AdminCatalogRepository } from '../../../infrastructure/admin-catalog.repository';
import { messageFrom } from '../../../../identity/infrastructure/auth.repository';
import { RsSelect, RsSelectOption } from '../../../../layout/ui/rs-select/rs-select';
import { ColorDot } from '../../components/color-dot/color-dot';

/** One photo of the gallery with the garment color the API read in it
 *  (the admin can correct it). The FIRST photo is the cover. */
interface Photo {
  url: string;
  color: string | null;
  color2: string | null;
}

/** Most photos a product keeps (the API accepts up to 20) */
const MAX_PHOTOS = 12;
const NEW_OPTION = '__new__';

@Component({
  selector: 'app-admin-product-form-page',
  imports: [RouterLink, RsSelect, ColorDot],
  templateUrl: './admin-product-form-page.html',
  styleUrl: './admin-product-form-page.scss',
})
export class AdminProductFormPage implements OnInit, UnsavedChangesAware {
  readonly store = inject(CatalogStore);
  readonly garmentTypesStore = inject(GarmentTypesStore);
  readonly colorsStore = inject(ColorsStore);
  readonly agentsStore = inject(AgentsStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private adminRepository = inject(AdminCatalogRepository);

  /** Blocked-exit feedback: the form shakes and the buttons pulse */
  readonly blocked = signal(false);
  private baseline = '';
  private leaving = false;

  readonly genderOptions = GENDER_OPTIONS;
  readonly genderLabel = genderLabel;
  readonly sizeLabel = sizeLabel;
  readonly colorLabel = colorLabel;
  readonly colorHex = colorHex;
  readonly maxPhotos = MAX_PHOTOS;

  readonly editingId = signal<string | null>(null);
  readonly notFound = signal(false);

  // ===== 1. Datos =====
  readonly name = signal('');
  readonly description = signal('');
  readonly category = signal('');
  /** Once the admin types a category, picking a type no longer overwrites it */
  private categoryTouched = false;
  readonly price = signal(0);
  /** First part of the SKU code: CJ, P, T, S, C… */
  readonly garmentType = signal('');

  // ===== 2. Fotos y colores =====
  readonly photos = signal<Photo[]>([]);
  /** Photos still going up to the API */
  readonly uploading = signal(0);
  readonly dragging = signal(false);

  // ===== 3. Tallas y stock =====
  readonly storeCode = signal('T1');
  readonly genders = signal<Gender[]>(['U']);
  readonly sizes = signal<string[]>([]);
  /** Stock typed for NEW cells, by cellKey(gender, size, color) */
  readonly stock = signal<Record<string, number>>({});
  /** Variants the product already has (fixed: their stock changes in Inventario) */
  readonly existing = signal<Variant[]>([]);

  /**
   * Si la tienda del formulario ya no existe (se eliminó), pasa a una tienda activa:
   * primero una donde el producto ya tiene tallas, si no, la primera de la lista.
   * Sin esto el desplegable queda vacío y las tallas nuevas irían a una tienda cerrada.
   */
  private readonly keepActiveStore = effect(() => {
    const active = this.agentsStore.agents().map(a => a.storeCode);
    const current = this.storeCode();
    if (active.length === 0 || active.includes(current)) return;
    const withStock = this.existing()
      .map(v => v.sku.split('-')[5])
      .find(code => active.includes(code));
    untracked(() => this.storeCode.set(withStock ?? active[0]));
  });

  // ===== 4. Código (SKU) =====
  /** SKU brand prefix: RS (RedSport), AD (Adidas), NK (Nike) */
  readonly brand = signal('RS');
  /** Model abbreviation: tells two models of the same type apart (CJ + NOVA) */
  readonly modelCode = signal('');
  readonly productCode = computed(() => `${this.garmentType()}${this.modelCode()}`.toUpperCase());
  /** Legacy codes that don't start with a known type code — shown as a hint, not blocking */
  readonly unresolvedLegacyCode = signal(false);

  // ===== 5. Visibilidad =====
  /** "Publicar en catálogo": off for a new product, so it can be saved
   *  (stock included) and shown only once its photos are ready */
  readonly published = signal(false);
  /** "Colocar en tendencias": only shows in Tendencias while also published */
  readonly featured = signal(false);

  readonly error = signal<string | null>(null);
  readonly saving = signal(false);

  // "+ Agregar tipo nuevo" inline mini-form
  readonly addingType = signal(false);
  readonly newTypeCode = signal('');
  readonly newTypeLabel = signal('');
  readonly newTypeError = signal<string | null>(null);

  // "+ Agregar color nuevo" inline mini-form, opened from a photo's color list
  readonly addingColorFor = signal<{ photo: number; slot: 'color' | 'color2' } | null>(null);
  readonly newColorCode = signal('');
  readonly newColorLabel = signal('');
  readonly newColorHex = signal('#777777');
  readonly newColorError = signal<string | null>(null);

  // ===== Options for the drop-downs =====
  readonly typeOptions = computed<RsSelectOption[]>(() => [
    ...this.garmentTypesStore.types().map(t => ({ value: t.code, label: t.label, hint: `(${t.code})` })),
    { value: NEW_OPTION, label: '+ Agregar tipo nuevo…', action: true },
  ]);

  readonly brandOptions: RsSelectOption[] = Object.entries(BRAND_CODES).map(([code, label]) => ({
    value: code,
    label,
    hint: `(${code})`,
  }));

  readonly storeOptions = computed<RsSelectOption[]>(() =>
    this.agentsStore.agents().map(a => ({ value: a.storeCode, label: a.name, hint: `(${a.storeCode})` }))
  );

  readonly colorOptions = computed<RsSelectOption[]>(() => [
    ...this.colorsStore.colors().map(c => ({ value: c.code, label: c.label, hex: c.hex })),
    { value: NEW_OPTION, label: '+ Agregar color nuevo…', action: true },
  ]);

  readonly secondColorOptions = computed<RsSelectOption[]>(() => [
    { value: '', label: 'Un solo color' },
    ...this.colorOptions(),
  ]);

  // ===== Table of sizes × colors =====
  readonly sizeChoices = computed(() => sizeChoices(this.genders()));
  readonly rows = computed<StockRow[]>(() => stockRows(this.genders(), this.sizes()));

  readonly existingHere = computed(() => existingByCell(this.existing(), this.storeCode()));

  /** Columns: the colors of the photos (in photo order) plus the colors the
   *  product already sells in the chosen tienda */
  readonly gridColors = computed(() => {
    const colors: string[] = [];
    for (const photo of this.photos()) {
      if (photo.color && !colors.includes(photo.color)) colors.push(photo.color);
    }
    for (const v of this.existingHere().values()) {
      if (!colors.includes(v.color)) colors.push(v.color);
    }
    return colors;
  });

  /** Second tone of each column, from its first photo (for the dot) */
  readonly secondTone = computed(() => {
    const map = new Map<string, string | null>();
    for (const photo of this.photos()) {
      if (photo.color && !map.has(photo.color)) map.set(photo.color, photo.color2);
    }
    return map;
  });

  /** Existing variants kept in other tiendas (not shown in the table) */
  readonly otherStoresCount = computed(
    () => this.existing().filter(v => v.sku.split('-')[5] !== this.storeCode()).length
  );

  readonly variants = computed<Variant[] | null>(() => {
    try {
      return gridVariants({
        brand: this.brand(),
        productCode: this.productCode(),
        storeCode: this.storeCode(),
        rows: this.rows(),
        colors: this.gridColors(),
        stock: this.stock(),
        existing: this.existing(),
      });
    } catch {
      return null;
    }
  });

  /** New variants that saving would create, and their units */
  readonly newVariants = computed(() => (this.variants() ?? []).filter(v => !this.existing().includes(v)));
  readonly newUnits = computed(() => this.newVariants().reduce((sum, v) => sum + v.totalStock, 0));

  /** Example SKU shown under the code fields */
  readonly skuExample = computed(() => {
    const row = this.rows()[0];
    const color = this.gridColors()[0] ?? 'NEG';
    return [this.brand(), this.productCode() || '…', row?.gender ?? 'U', row?.size ?? 'M', color, this.storeCode()].join('-');
  });

  /** What still blocks saving, in plain words (empty = ready) */
  readonly missing = computed(() => {
    const list: string[] = [];
    if (!this.name().trim()) list.push('el nombre');
    if (this.price() <= 0) list.push('el precio');
    if (!this.garmentType() && !this.unresolvedLegacyCode()) list.push('el tipo de prenda');
    if (!this.category().trim()) list.push('la categoría');
    if (this.gridColors().length === 0) list.push('una foto con su color');
    if (this.rows().length === 0 && this.existing().length === 0) list.push('las tallas');
    if (!this.agentsStore.byCode(this.storeCode()) && this.existing().length === 0) list.push('la tienda');
    if (!/^[A-Z0-9]{2,6}$/.test(this.productCode())) list.push('el modelo (código del SKU)');
    return list;
  });

  readonly canSave = computed(() => {
    const variants = this.variants();
    return this.missing().length === 0 && !!variants && isGridValid(variants);
  });

  ngOnInit(): void {
    this.garmentTypesStore.load();
    this.colorsStore.load();
    // The tienda list (T1…TN) comes from /api/stores; nobody else loads it
    // when the admin opens the form directly
    if (this.agentsStore.count() === 0) this.agentsStore.load();
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.baseline = this.snapshot();
      return;
    }

    if (this.store.adminLoaded() && this.store.allProducts().some(p => p.id === id)) {
      this.fillFormFrom(this.store.allProducts().find(p => p.id === id)!);
      return;
    }
    // Fresh entry: the admin list (published or not) comes from the API
    this.adminRepository.getProducts().subscribe({
      next: products => {
        const product = products.find(p => p.id === id);
        if (product) this.fillFormFrom(product);
        else this.notFound.set(true);
      },
      error: err => this.error.set(messageFrom(err, 'No se pudo cargar el producto.')),
    });
  }

  // ===== Unsaved-changes contract (blocks leaving mid-edit) =====

  /** Serialized form state — dirty means it differs from the baseline */
  private snapshot(): string {
    return JSON.stringify({
      name: this.name(),
      description: this.description(),
      category: this.category(),
      price: this.price(),
      photos: this.photos(),
      brand: this.brand(),
      storeCode: this.storeCode(),
      code: this.productCode(),
      published: this.published(),
      featured: this.featured(),
      genders: this.genders(),
      sizes: this.sizes(),
      stock: this.stock(),
    });
  }

  hasUnsavedChanges(): boolean {
    return !this.leaving && !this.notFound() && this.snapshot() !== this.baseline;
  }

  notifyBlockedNavigation(): void {
    if (this.blocked()) return; // let the current animation finish
    this.blocked.set(true);
    setTimeout(() => this.blocked.set(false), 1200);
  }

  /** The explicit way out: cancelling discards the changes on purpose */
  cancel(): void {
    this.leaving = true;
    this.router.navigate(['/admin/productos']);
  }

  private fillFormFrom(product: Product): void {
    this.editingId.set(product.id);
    this.name.set(product.name);
    this.description.set(product.description);
    this.category.set(product.category);
    this.categoryTouched = true;
    this.price.set(product.price);
    const images = product.images?.length ? product.images : [];
    this.photos.set(
      images.map((url, i) => ({
        url,
        color: product.imageColors?.[i]?.color ?? null,
        color2: product.imageColors?.[i]?.color2 ?? null,
      }))
    );
    this.published.set(product.published);
    this.featured.set(product.featured);
    // SKU segments: [BRAND]-[CODE]-[GENDER]-[SIZE]-[COLOR]-[STORE]
    const segments = product.variants[0]?.sku.split('-') ?? [];
    this.brand.set(segments[0] || 'RS');
    this.storeCode.set(segments[5] || 'T1');
    const fullCode = segments[1] ?? '';
    const split = splitProductCode(fullCode, this.garmentTypesStore.types());
    if (split) {
      this.garmentType.set(split.typeCode);
      this.modelCode.set(split.modelCode);
      this.unresolvedLegacyCode.set(false);
    } else {
      // Older/manual code that doesn't start with a known type — keep it
      // as the "model" part so nothing breaks, just flag it.
      this.garmentType.set('');
      this.modelCode.set(fullCode);
      this.unresolvedLegacyCode.set(fullCode.length > 0);
    }
    this.existing.set(product.variants);
    this.genders.set(GENDER_OPTIONS.map(([g]) => g).filter(g => product.variants.some(v => v.gender === g)));
    this.sizes.set([...new Set(product.variants.map(v => v.size))]);
    this.baseline = this.snapshot();
    this.detectMissingColors();
  }

  /** Photos saved before the color detection existed: ask the API for theirs */
  private detectMissingColors(): void {
    this.photos().forEach(photo => {
      if (photo.color) return;
      this.adminRepository.detectColors(photo.url)?.subscribe({
        next: found => {
          if (!found.color) return;
          this.photos.update(list =>
            list.map(p => (p.url === photo.url && !p.color ? { ...p, ...found } : p))
          );
        },
        error: () => undefined, // the admin can still pick it by hand
      });
    });
  }

  // ===== 1. Datos =====

  onText(field: 'name' | 'description' | 'modelCode', event: Event): void {
    const input = event.target as HTMLInputElement;
    if (field === 'modelCode') {
      const clean = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      input.value = clean;
      this.modelCode.set(clean);
      return;
    }
    this[field].set(input.value);
  }

  onCategory(event: Event): void {
    this.categoryTouched = true;
    this.category.set((event.target as HTMLInputElement).value);
  }

  onPrice(event: Event): void {
    this.price.set(Number((event.target as HTMLInputElement).value) || 0);
  }

  onGarmentType(value: string): void {
    if (value === NEW_OPTION) {
      this.addingType.set(true);
      return;
    }
    this.garmentType.set(value);
    this.unresolvedLegacyCode.set(false);
    const type = this.garmentTypesStore.types().find(t => t.code === value);
    if (type && !this.categoryTouched) this.category.set(categoryForGarmentType(type.label));
  }

  onNewTypeCode(event: Event): void {
    this.newTypeCode.set((event.target as HTMLInputElement).value);
  }

  onNewTypeLabel(event: Event): void {
    this.newTypeLabel.set((event.target as HTMLInputElement).value);
  }

  confirmNewType(): void {
    const err = this.garmentTypesStore.addType(this.newTypeCode(), this.newTypeLabel(), saved => {
      if (saved) this.error.set(saved);
    });
    if (err) {
      this.newTypeError.set(err);
      return;
    }
    this.onGarmentType(this.newTypeCode().trim().toUpperCase());
    this.cancelNewType();
  }

  cancelNewType(): void {
    this.addingType.set(false);
    this.newTypeCode.set('');
    this.newTypeLabel.set('');
    this.newTypeError.set(null);
  }

  // ===== 2. Fotos y colores =====

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.upload(Array.from(input.files ?? []));
    input.value = ''; // allow re-selecting the same file
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.upload(Array.from(event.dataTransfer?.files ?? []));
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  /** Uploads every photo (max 5 MB each); the API answers with its color */
  private upload(files: File[]): void {
    const room = MAX_PHOTOS - this.photos().length - this.uploading();
    const images = files.filter(f => f.type.startsWith('image/'));
    if (images.length > room) {
      this.error.set(`Puedes tener hasta ${MAX_PHOTOS} fotos por producto.`);
    }
    const accepted = images.slice(0, Math.max(0, room)).filter(file => {
      if (file.size <= 5 * 1024 * 1024) return true;
      this.error.set(`"${file.name}" pesa más de 5 MB. Usa una foto más liviana.`);
      return false;
    });
    if (accepted.length === 0) return;
    this.uploading.update(n => n + accepted.length);
    // One after another, so the photos keep the order the admin chose them in
    // (the first one chosen is the cover)
    from(accepted)
      .pipe(
        concatMap(file =>
          this.adminRepository.uploadImage(file).pipe(
            catchError(err => {
              this.error.set(messageFrom(err, `No se pudo subir "${file.name}".`));
              return of(null);
            }),
            finalize(() => this.uploading.update(n => n - 1))
          )
        )
      )
      .subscribe(photo => {
        if (photo) this.photos.update(list => [...list, photo]);
      });
  }

  removePhoto(index: number): void {
    this.photos.update(list => list.filter((_, i) => i !== index));
  }

  /** The clicked photo becomes the cover (first position) */
  makeCover(index: number): void {
    this.photos.update(list => {
      if (index === 0) return list;
      const next = [...list];
      const [photo] = next.splice(index, 1);
      next.unshift(photo);
      return next;
    });
  }

  setPhotoColor(index: number, slot: 'color' | 'color2', value: string): void {
    if (value === NEW_OPTION) {
      this.addingColorFor.set({ photo: index, slot });
      return;
    }
    this.photos.update(list =>
      list.map((p, i) => {
        if (i !== index) return p;
        const next = { ...p, [slot]: value || null };
        if (next.color2 === next.color) next.color2 = null;
        return next;
      })
    );
  }

  onNewColorCode(event: Event): void {
    this.newColorCode.set((event.target as HTMLInputElement).value);
  }

  onNewColorLabel(event: Event): void {
    this.newColorLabel.set((event.target as HTMLInputElement).value);
  }

  onNewColorHex(event: Event): void {
    this.newColorHex.set((event.target as HTMLInputElement).value);
  }

  confirmNewColor(): void {
    const target = this.addingColorFor();
    const err = this.colorsStore.addColor(
      this.newColorCode(),
      this.newColorLabel(),
      saved => {
        if (saved) this.error.set(saved);
      },
      this.newColorHex()
    );
    if (err) {
      this.newColorError.set(err);
      return;
    }
    if (target) this.setPhotoColor(target.photo, target.slot, this.newColorCode().trim().toUpperCase());
    this.cancelNewColor();
  }

  cancelNewColor(): void {
    this.addingColorFor.set(null);
    this.newColorCode.set('');
    this.newColorLabel.set('');
    this.newColorHex.set('#777777');
    this.newColorError.set(null);
  }

  // ===== 3. Tallas y stock =====

  isLockedGender(gender: Gender): boolean {
    return this.existing().some(v => v.gender === gender);
  }

  isLockedSize(size: string): boolean {
    return this.existing().some(v => v.size === size);
  }

  toggleGender(gender: Gender): void {
    if (this.isLockedGender(gender)) return;
    this.genders.update(list => (list.includes(gender) ? list.filter(g => g !== gender) : [...list, gender]));
    // sizes nobody can wear anymore leave the table
    const allowed = sizeChoices(this.genders());
    this.sizes.update(list => list.filter(s => allowed.includes(s) || this.isLockedSize(s)));
  }

  toggleSize(size: string): void {
    if (this.isLockedSize(size)) return;
    this.sizes.update(list => (list.includes(size) ? list.filter(s => s !== size) : [...list, size]));
  }

  onStore(value: string): void {
    this.storeCode.set(value);
  }

  existingCell(row: StockRow, color: string): Variant | undefined {
    return this.existingHere().get(cellKey(row.gender, row.size, color));
  }

  cellValue(row: StockRow, color: string): number {
    return this.stock()[cellKey(row.gender, row.size, color)] ?? 0;
  }

  onCell(row: StockRow, color: string, event: Event): void {
    const value = Math.max(0, Math.floor(Number((event.target as HTMLInputElement).value) || 0));
    this.stock.update(map => ({ ...map, [cellKey(row.gender, row.size, color)]: value }));
  }

  // ===== Guardar =====

  save(): void {
    vibrateOnSave();
    const variants = this.variants();
    if (!this.canSave() || !variants || this.saving() || this.uploading() > 0) return;

    const id = this.editingId();
    // In an existing product the code travels inside its SKUs
    const productCode = id ? (variants[0]?.sku.split('-')[1] ?? this.productCode()) : this.productCode();

    this.saving.set(true);
    this.error.set(null);
    this.store.saveProduct(
      id,
      {
        productCode,
        name: this.name().trim(),
        description: this.description().trim(),
        category: this.category().trim(),
        price: Math.round(this.price() * 100) / 100,
        published: this.published(),
        featured: this.featured(),
        variants,
        imageUrls: this.photos().map(p => p.url),
        imageColors: this.photos().map(p => ({ color: p.color, color2: p.color2 })),
      },
      error => {
        this.saving.set(false);
        if (error) {
          this.error.set(error);
          return;
        }
        this.leaving = true; // saved: the guard lets us out
        this.router.navigate(['/admin/productos']);
      }
    );
  }
}
