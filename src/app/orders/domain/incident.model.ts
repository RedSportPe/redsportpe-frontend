/** "Reportar incidente": lo que el cliente cuenta de su pedido web y cómo lo revisa la administradora. */
export type IncidentCategory = 'pago' | 'entrega' | 'producto' | 'datos' | 'otro';

export const INCIDENT_CATEGORIES: { value: IncidentCategory; label: string }[] = [
  { value: 'pago', label: 'Pago' },
  { value: 'entrega', label: 'Entrega' },
  { value: 'producto', label: 'Producto (talla, color, estado)' },
  { value: 'datos', label: 'Mis datos de entrega' },
  { value: 'otro', label: 'Otro' },
];

export function incidentCategoryLabel(value: string): string {
  return INCIDENT_CATEGORIES.find(c => c.value === value)?.label ?? value;
}

/** OPEN = por revisar · NEEDS_INFO = faltan datos (el cliente responde) · RESOLVED */
export type IncidentStatus = 'OPEN' | 'NEEDS_INFO' | 'RESOLVED';

export const INCIDENT_STATUS_LABELS: Record<IncidentStatus, string> = {
  OPEN: 'Por revisar',
  NEEDS_INFO: 'Faltan datos',
  RESOLVED: 'Resuelto',
};

export interface Incident {
  id: string;
  orderId: string;
  category: IncidentCategory;
  message: string;
  status: IncidentStatus;
  adminNote: string | null;
  customerReply: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminIncident extends Incident {
  reviewedBy: string | null;
  order: {
    id: string;
    code: string;
    status: string;
    customerName: string;
    phone: string | null;
    method: string;
    total: number;
  } | null;
}

/** Mismas reglas que el API: 5 a 1000 caracteres. */
export function incidentMessageError(message: string): string | null {
  const t = message.trim();
  if (t.length < 5) return 'Cuéntanos un poco más (5 caracteres como mínimo).';
  if (t.length > 1000) return 'Máximo 1000 caracteres.';
  return null;
}

/** Cuántos reportes hay en cada estado (para los filtros de la administradora). */
export function countByStatus(list: { status: IncidentStatus }[]): Record<IncidentStatus, number> {
  const counts: Record<IncidentStatus, number> = { OPEN: 0, NEEDS_INFO: 0, RESOLVED: 0 };
  for (const i of list) counts[i.status]++;
  return counts;
}
