import { Order } from './order.model';

/** Why a garment could not go back into a renewed order */
export type NotRenewedReason = 'SIN_STOCK' | 'NO_DISPONIBLE';

export interface RenewedLine {
  sku: string;
  productName: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: number;
}

export interface NotRenewedLine {
  sku: string;
  productName: string;
  imageUrl: string | null;
  quantity: number;
  reason: NotRenewedReason;
  /** Units left today (only for SIN_STOCK) */
  available: number;
}

/** What POST /orders/:id/renew-qr did: the garments asked again and the ones left out */
export interface OrderRenewal {
  requested: number;
  renewed: RenewedLine[];
  notRenewed: NotRenewedLine[];
}

export interface RenewalOutcome {
  order: Order;
  renewal: OrderRenewal;
}

/** "4 de 5 prendas renovadas" */
export function renewalHeadline(r: OrderRenewal): string {
  const total = r.requested;
  const done = r.renewed.length;
  if (done === 0) return total === 1 ? 'No se pudo renovar la prenda' : `No se pudo renovar ninguna de las ${total} prendas`;
  if (done === total) return total === 1 ? 'Tu prenda se renovó' : `${done} de ${total} prendas renovadas`;
  return `${done} de ${total} prendas renovadas`;
}

export function isFullRenewal(r: OrderRenewal): boolean {
  return r.renewed.length > 0 && r.notRenewed.length === 0;
}

/** Short reason under a garment that stayed out */
export function notRenewedText(line: NotRenewedLine): string {
  if (line.reason === 'NO_DISPONIBLE') return 'Ya no está disponible en la tienda.';
  if (line.available <= 0) return 'Sin stock.';
  const unit = line.available === 1 ? 'unidad' : 'unidades';
  return `Sin stock suficiente: pediste ${line.quantity} y quedan ${line.available} ${unit}.`;
}
