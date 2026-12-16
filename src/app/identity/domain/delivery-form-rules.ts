import { DeliveryMethod } from './delivery-info.model';
import { AgencyLookup } from './peru-location.model';

/** Lo que el cliente llena en "Datos de entrega". */
export interface DeliveryForm {
  method: DeliveryMethod | null;
  phone: string;
  dni: string;
  ubigeo: string;
  address: string;
  reference: string;
  agencyId: string | null;
}

export const NO_COVERAGE =
  'Sin cobertura: el motorizado solo llega a Lima Metropolitana. Elige Agencia Shalom.';

/** Celular peruano: 9 dígitos que empiezan con 9 (se ignoran los espacios). */
export function validPhone(phone: string): boolean {
  return /^9\d{8}$/.test(phone.replace(/\s+/g, ''));
}

export function validDni(dni: string): boolean {
  return /^\d{8}$/.test(dni.trim());
}

/**
 * Qué falta para guardar, en el orden del formulario (lista vacía = se puede).
 * lookup es la respuesta de agencias del distrito elegido (null mientras carga).
 */
export function deliveryFormProblems(form: DeliveryForm, lookup: AgencyLookup | null): string[] {
  const problems: string[] = [];
  if (!validPhone(form.phone)) problems.push('Celular de 9 dígitos que empiece con 9');
  if (!validDni(form.dni)) problems.push('DNI de 8 dígitos');
  if (!/^\d{6}$/.test(form.ubigeo)) problems.push('Departamento, provincia y distrito');
  if (form.address.trim().length > 200 || form.reference.trim().length > 200)
    problems.push('Dirección y referencia de 200 caracteres como máximo');
  if (!form.method) problems.push('Modo de envío');
  if (form.method === 'motorizado') {
    if (lookup && !lookup.motorizadoCovers) problems.push(NO_COVERAGE);
    if (form.address.trim().length < 5) problems.push('Dirección (calle y número)');
  }
  if (form.method === 'shalom' && !form.agencyId) problems.push('Agencia Shalom');
  return problems;
}

/**
 * Agencia que se elige sola: si en el distrito hay una sola, esa. Si hay
 * varias, se mantiene la que ya estaba elegida (si sigue en la lista).
 */
export function autoAgency(lookup: AgencyLookup, current: string | null): string | null {
  const ids = lookup.agencies.map((a) => a.id);
  if (lookup.matchedBy === 'district' && ids.length === 1) return ids[0];
  return current && ids.includes(current) ? current : null;
}
