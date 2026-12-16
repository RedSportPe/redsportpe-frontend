/** Cómo llega el pedido: motorizado (solo Lima Metropolitana) o agencia Shalom. */
export type DeliveryMethod = 'motorizado' | 'shalom';

/**
 * Datos de entrega guardados en "Mi cuenta". El checkout los usa tal cual:
 * si complete es false (perfil antiguo, sin DNI ni distrito), hay que
 * completarlos antes de comprar.
 */
export interface DeliveryInfo {
  method: DeliveryMethod | null;
  phone: string;
  dni: string | null;
  /** Distrito: ubigeo INEI de 6 dígitos. */
  ubigeo: string | null;
  department: string | null;
  province: string | null;
  district: string | null;
  /** Calle y número (obligatoria para motorizado). */
  address: string | null;
  reference: string | null;
  agencyId: string | null;
  /** Nombre y dirección de la agencia Shalom elegida. */
  agency: string | null;
  complete: boolean;
}

/** Lo que el cliente envía al guardar: el API pone departamento, provincia y distrito. */
export interface DeliveryInfoInput {
  method: DeliveryMethod;
  phone: string;
  dni: string;
  ubigeo: string;
  address: string;
  reference: string;
  agencyId: string | null;
}

/** Una línea legible del lugar: "Miraflores, Lima, Lima". */
export function placeOf(info: Pick<DeliveryInfo, 'district' | 'province' | 'department'>): string {
  return [info.district, info.province, info.department].filter(Boolean).join(', ');
}

export const DELIVERY_METHOD_LABEL: Record<DeliveryMethod, string> = {
  motorizado: 'Motorizado',
  shalom: 'Agencia Shalom',
};
