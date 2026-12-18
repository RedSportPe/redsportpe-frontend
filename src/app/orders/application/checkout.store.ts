import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthStore } from '../../identity/application/auth.store';
import { DeliveryOptionsRepository } from '../../identity/infrastructure/delivery-options.repository';
import { autoAgency } from '../../identity/domain/delivery-form-rules';
import { AgencyLookup, DepartmentOption } from '../../identity/domain/peru-location.model';
import {
  CheckoutDraft,
  CheckoutStepId,
  EMPTY_DRAFT,
  draftFromSaved,
  firstOpenStep,
  hasCompleteSaved,
  profileSaveMode,
  stepProblems,
} from '../domain/checkout-steps';
import { CheckoutDeliveryRequest } from '../infrastructure/orders.repository';

/**
 * 'ask' = ya tiene datos completos en Mi cuenta y aún no dijo si autorrellenar;
 * 'yes' / 'no' = ya respondió; 'none' = no tenía datos, no hay nada que preguntar.
 */
export type AutofillAnswer = 'ask' | 'yes' | 'no' | 'none';

interface SavedCheckout {
  owner: string;
  draft: CheckoutDraft;
  autofill: AutofillAnswer;
  saveToProfile: boolean;
}

const STORAGE_KEY = 'redsport_checkout';

/**
 * Borrador del checkout por pasos (/checkout/datos → direccion → envio → pago).
 * Vive mientras dura la pestaña (sessionStorage), así un recargo o el botón
 * Atrás no borran lo escrito. Es de UNA cuenta: otra sesión empieza de cero.
 */
@Injectable({ providedIn: 'root' })
export class CheckoutStore {
  private auth = inject(AuthStore);
  private options = inject(DeliveryOptionsRepository);

  private owner: string | null = null;
  private readonly _draft = signal<CheckoutDraft>(EMPTY_DRAFT);
  private readonly _autofill = signal<AutofillAnswer>('none');
  private readonly _saveToProfile = signal(false);

  readonly draft = this._draft.asReadonly();
  readonly autofill = this._autofill.asReadonly();
  /** Casilla "guardar en Mi cuenta" (solo cuenta cuando ya tenía otros datos) */
  readonly saveToProfile = this._saveToProfile.asReadonly();

  // ── Ubigeo y agencias del distrito elegido ──
  readonly departments = signal<DepartmentOption[]>([]);
  readonly locationsError = signal<string | null>(null);
  readonly lookup = signal<AgencyLookup | null>(null);
  readonly lookupLoading = signal(false);
  private locationsAsked = false;

  /** Solo el distrito: escribir en otro campo no vuelve a pedir agencias */
  private readonly ubigeo = computed(() => this._draft().ubigeo);

  readonly savedInfo = computed(() => this.auth.currentUser()?.deliveryInfo ?? null);
  readonly saveMode = computed(() => profileSaveMode(this._draft(), this.savedInfo()));

  constructor() {
    this.restore();

    // Otra cuenta (o cerrar sesión): el borrador no pasa de una persona a otra.
    effect(() => {
      const id = this.auth.currentUser()?.id ?? null;
      untracked(() => {
        if (id !== this.owner) this.clear();
      });
    });

    // Guardar el borrador en la pestaña
    effect(() => {
      const snapshot: SavedCheckout | null = this.owner
        ? {
            owner: this.owner,
            draft: this._draft(),
            autofill: this._autofill(),
            saveToProfile: this._saveToProfile(),
          }
        : null;
      try {
        if (snapshot) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
        else sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        /* sin almacenamiento: el borrador vive solo en memoria */
      }
    });

    // Al cambiar de distrito: agencias cercanas y si llega el motorizado.
    effect((onCleanup) => {
      const ubigeo = this.ubigeo();
      untracked(() => {
        this.lookup.set(null);
        this.lookupLoading.set(false);
      });
      if (!/^\d{6}$/.test(ubigeo)) return;
      untracked(() => this.lookupLoading.set(true));
      const sub = this.options.agencies(ubigeo).subscribe({
        next: (found) => {
          this.lookup.set(found);
          this.lookupLoading.set(false);
          const d = this._draft();
          const agencyId = autoAgency(found, d.agencyId);
          // Fuera de cobertura no se deja elegido el motorizado.
          const method = !found.motorizadoCovers && d.method === 'motorizado' ? 'shalom' : d.method;
          if (agencyId !== d.agencyId || method !== d.method) this.update({ agencyId, method });
        },
        error: () => this.lookupLoading.set(false),
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  /** Al entrar al checkout: prepara el borrador de esta cuenta si aún no hay uno. */
  start(): void {
    const user = this.auth.currentUser();
    if (!user) return;
    if (this.owner !== user.id) {
      this.owner = user.id;
      const saved = user.deliveryInfo;
      this._saveToProfile.set(false);
      if (hasCompleteSaved(saved)) {
        this._draft.set(EMPTY_DRAFT);
        this._autofill.set('ask');
      } else {
        this._draft.set({ ...EMPTY_DRAFT, fullName: user.name });
        this._autofill.set('none');
      }
    }
    this.loadLocations();
  }

  /** "¿Usamos tus datos guardados?" Sí rellena todo; No deja los campos vacíos. */
  answerAutofill(yes: boolean): void {
    const user = this.auth.currentUser();
    const saved = user?.deliveryInfo;
    if (yes && user && hasCompleteSaved(saved)) {
      this._draft.set(draftFromSaved(saved, user.name));
      this._autofill.set('yes');
    } else {
      this._draft.set(EMPTY_DRAFT);
      this._autofill.set('no');
    }
  }

  update(patch: Partial<CheckoutDraft>): void {
    this._draft.update((d) => ({ ...d, ...patch }));
  }

  setSaveToProfile(value: boolean): void {
    this._saveToProfile.set(value);
  }

  problemsOf(step: CheckoutStepId): string[] {
    return stepProblems(step, this._draft(), this.lookup());
  }

  /** El paso al que se puede entrar de verdad (no se salta uno a medias). */
  allowedStep(wanted: CheckoutStepId): CheckoutStepId {
    return firstOpenStep(wanted, this._draft(), this.lookup());
  }

  /** Lo que viaja en POST /orders junto con las prendas. */
  deliveryRequest(): { data: CheckoutDeliveryRequest; saveToProfile: boolean } | null {
    const d = this._draft();
    if (!d.method) return null;
    return {
      data: {
        fullName: d.fullName.trim(),
        method: d.method,
        phone: d.phone.replace(/\s+/g, ''),
        dni: d.dni.trim(),
        ubigeo: d.ubigeo,
        address: d.address.trim(),
        reference: d.reference.trim(),
        agencyId: d.method === 'shalom' ? d.agencyId : null,
      },
      saveToProfile: this.saveMode() === 'ask' && this._saveToProfile(),
    };
  }

  /** Pedido creado (o sesión cerrada): la próxima compra empieza de nuevo. */
  clear(): void {
    this.owner = null;
    this._draft.set(EMPTY_DRAFT);
    this._autofill.set('none');
    this._saveToProfile.set(false);
  }

  private loadLocations(): void {
    if (this.locationsAsked && !this.locationsError()) return;
    this.locationsAsked = true;
    this.locationsError.set(null);
    this.options.locations().subscribe({
      next: (list) => this.departments.set(list),
      error: () => {
        this.locationsError.set('No pudimos cargar los distritos. Recarga la página.');
      },
    });
  }

  private restore(): void {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as SavedCheckout;
      if (saved.owner !== this.auth.currentUser()?.id) return;
      this.owner = saved.owner;
      this._draft.set({ ...EMPTY_DRAFT, ...saved.draft });
      this._autofill.set(saved.autofill);
      this._saveToProfile.set(!!saved.saveToProfile);
    } catch {
      /* borrador ilegible: se empieza de cero */
    }
  }
}
