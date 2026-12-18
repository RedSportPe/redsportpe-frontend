import { DeliveryInfo, DeliveryMethod } from '../../identity/domain/delivery-info.model';
import { NO_COVERAGE, validDni, validPhone } from '../../identity/domain/delivery-form-rules';
import { AgencyLookup } from '../../identity/domain/peru-location.model';

/** Pasos del checkout, en orden. Cada uno tiene su dirección: /checkout/<id>. */
export type CheckoutStepId = 'datos' | 'direccion' | 'envio' | 'pago';

export interface CheckoutStep {
  id: CheckoutStepId;
  label: string;
}

export const CHECKOUT_STEPS: readonly CheckoutStep[] = [
  { id: 'datos', label: 'Tus datos' },
  { id: 'direccion', label: 'Dirección' },
  { id: 'envio', label: 'Envío' },
  { id: 'pago', label: 'Pago' },
];

export function isCheckoutStep(value: string | null | undefined): value is CheckoutStepId {
  return CHECKOUT_STEPS.some((s) => s.id === value);
}

/** Lo que el cliente llena en el checkout. */
export interface CheckoutDraft {
  /** Quien recibe el pedido (solo para este pedido; no cambia el nombre de la cuenta). */
  fullName: string;
  phone: string;
  dni: string;
  /** Distrito: ubigeo INEI de 6 dígitos. */
  ubigeo: string;
  address: string;
  reference: string;
  method: DeliveryMethod | null;
  agencyId: string | null;
}

export const EMPTY_DRAFT: CheckoutDraft = {
  fullName: '',
  phone: '',
  dni: '',
  ubigeo: '',
  address: '',
  reference: '',
  method: null,
  agencyId: null,
};

export const MAX_NAME = 120;

/** El borrador lleno con los datos guardados en Mi cuenta ("Sí, autorrellenar"). */
export function draftFromSaved(info: DeliveryInfo, accountName: string): CheckoutDraft {
  return {
    fullName: accountName,
    phone: info.phone ?? '',
    dni: info.dni ?? '',
    ubigeo: info.ubigeo ?? '',
    address: info.address ?? '',
    reference: info.reference ?? '',
    method: info.method,
    agencyId: info.method === 'shalom' ? info.agencyId : null,
  };
}

/** ¿Mi cuenta ya tiene datos de entrega completos? Entonces se pregunta si autorrellenar. */
export function hasCompleteSaved(info: DeliveryInfo | null | undefined): info is DeliveryInfo {
  return !!info && info.complete && (info.method === 'motorizado' || info.method === 'shalom');
}

/**
 * Qué falta en un paso (lista vacía = se puede seguir).
 * lookup son las agencias y la cobertura del distrito elegido (null mientras carga).
 */
export function stepProblems(
  step: CheckoutStepId,
  draft: CheckoutDraft,
  lookup: AgencyLookup | null,
): string[] {
  const problems: string[] = [];
  switch (step) {
    case 'datos': {
      const name = draft.fullName.trim();
      if (name.length < 2) problems.push('Nombre de quien recibe');
      if (name.length > MAX_NAME) problems.push(`Nombre de ${MAX_NAME} caracteres como máximo`);
      if (!validPhone(draft.phone)) problems.push('Celular de 9 dígitos que empiece con 9');
      if (!validDni(draft.dni)) problems.push('DNI de 8 dígitos');
      break;
    }
    case 'direccion':
      if (!/^\d{6}$/.test(draft.ubigeo)) problems.push('Departamento, provincia y distrito');
      if (draft.address.trim().length > 200 || draft.reference.trim().length > 200)
        problems.push('Dirección y referencia de 200 caracteres como máximo');
      break;
    case 'envio':
      if (!draft.method) problems.push('Modo de envío');
      if (draft.method === 'motorizado') {
        if (lookup && !lookup.motorizadoCovers) problems.push(NO_COVERAGE);
        if (draft.address.trim().length < 5)
          problems.push('Para el motorizado, escribe tu dirección (calle y número) en el paso Dirección');
      }
      if (draft.method === 'shalom' && !draft.agencyId) problems.push('Agencia Shalom');
      break;
    case 'pago':
      break;
  }
  return problems;
}

/**
 * El primer paso que aún falta completar antes de `wanted` (o `wanted` si todo
 * lo anterior está listo). Así nadie salta al pago con datos a medias.
 */
export function firstOpenStep(
  wanted: CheckoutStepId,
  draft: CheckoutDraft,
  lookup: AgencyLookup | null,
): CheckoutStepId {
  for (const step of CHECKOUT_STEPS) {
    if (step.id === wanted) return wanted;
    if (stepProblems(step.id, draft, lookup).length > 0) return step.id;
  }
  return wanted;
}

export function nextStep(step: CheckoutStepId): CheckoutStepId | null {
  const i = CHECKOUT_STEPS.findIndex((s) => s.id === step);
  return CHECKOUT_STEPS[i + 1]?.id ?? null;
}

export function previousStep(step: CheckoutStepId): CheckoutStepId | null {
  const i = CHECKOUT_STEPS.findIndex((s) => s.id === step);
  return i > 0 ? CHECKOUT_STEPS[i - 1].id : null;
}

const same = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? '').trim() === (b ?? '').trim();

/** ¿Lo que llenó es lo mismo que ya tiene en Mi cuenta? (el nombre no se guarda ahí) */
export function sameAsSaved(draft: CheckoutDraft, info: DeliveryInfo): boolean {
  return (
    draft.method === info.method &&
    same(draft.phone.replace(/\s+/g, ''), info.phone) &&
    same(draft.dni, info.dni) &&
    same(draft.ubigeo, info.ubigeo) &&
    same(draft.address, info.address) &&
    same(draft.reference, info.reference) &&
    (draft.method !== 'shalom' || same(draft.agencyId, info.agencyId))
  );
}

/**
 * Qué pasa con Mi cuenta al comprar:
 * - 'auto': no tenía datos completos, se guardan solos.
 * - 'ask': ya tenía otros datos; solo se reemplazan si marca la casilla.
 * - 'none': son los mismos datos, no hay nada que guardar.
 */
export function profileSaveMode(
  draft: CheckoutDraft,
  saved: DeliveryInfo | null | undefined,
): 'auto' | 'ask' | 'none' {
  if (!hasCompleteSaved(saved)) return 'auto';
  return sameAsSaved(draft, saved) ? 'none' : 'ask';
}
