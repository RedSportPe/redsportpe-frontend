/** Libro de Reclamaciones virtual (Ley 32495): la hoja del consumidor y su respuesta. */

export type ComplaintKind = 'RECLAMO' | 'QUEJA';
export type ComplaintItemType = 'PRODUCTO' | 'SERVICIO';
export type DocumentType = 'DNI' | 'CE' | 'PASAPORTE' | 'RUC';
export type ComplaintStatus = 'OPEN' | 'ANSWERED';

export const COMPLAINT_KINDS: { value: ComplaintKind; label: string; hint: string }[] = [
  { value: 'RECLAMO', label: 'Reclamo', hint: 'No estás conforme con el producto o servicio.' },
  { value: 'QUEJA', label: 'Queja', hint: 'No estás conforme con la atención que recibiste.' },
];

export const DOCUMENT_TYPES: { value: DocumentType; label: string }[] = [
  { value: 'DNI', label: 'DNI' },
  { value: 'CE', label: 'Carné de extranjería' },
  { value: 'PASAPORTE', label: 'Pasaporte' },
  { value: 'RUC', label: 'RUC' },
];

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  OPEN: 'Por responder',
  ANSWERED: 'Respondido',
};

/** Plazo legal para responder (días hábiles). */
export const ANSWER_BUSINESS_DAYS = 15;

/** Proveedor que encabeza la hoja (GET /complaint-book/provider). */
export interface ComplaintProvider {
  legalName: string;
  ruc: string;
  fiscalAddress: string;
  website: string;
}

/** Lo que llena el consumidor (POST /complaint-book). */
export interface ComplaintSheetForm {
  fullName: string;
  documentType: DocumentType;
  documentNumber: string;
  address: string;
  phone: string;
  email: string;
  isMinor: boolean;
  guardianName: string;
  itemType: ComplaintItemType;
  orderCode: string;
  amount: string;
  itemDescription: string;
  kind: ComplaintKind;
  detail: string;
  request: string;
  accepted: boolean;
}

/** Lo que devuelve el API al guardar: el número de hoja y hasta cuándo se responde. */
export interface ComplaintReceipt {
  id: string;
  code: string;
  kind: ComplaintKind;
  email: string;
  dueDate: string;
  createdAt: string;
}

/** Hoja completa en el panel de la administradora. */
export interface AdminComplaint {
  id: string;
  code: string;
  kind: ComplaintKind;
  status: ComplaintStatus;
  fullName: string;
  documentType: DocumentType;
  documentNumber: string;
  address: string;
  phone: string;
  email: string;
  isMinor: boolean;
  guardianName: string | null;
  itemType: ComplaintItemType;
  orderCode: string | null;
  amount: number | null;
  itemDescription: string;
  detail: string;
  request: string;
  dueDate: string;
  businessDaysLeft: number | null;
  response: string | null;
  answeredBy: string | null;
  answeredAt: string | null;
  createdAt: string;
  emailed?: boolean;
}

export function emptyComplaintForm(): ComplaintSheetForm {
  return {
    fullName: '',
    documentType: 'DNI',
    documentNumber: '',
    address: '',
    phone: '',
    email: '',
    isMinor: false,
    guardianName: '',
    itemType: 'PRODUCTO',
    orderCode: '',
    amount: '',
    itemDescription: '',
    kind: 'RECLAMO',
    detail: '',
    request: '',
    accepted: false,
  };
}

const DOCUMENT_PATTERNS: Record<DocumentType, RegExp> = {
  DNI: /^\d{8}$/,
  CE: /^[A-Za-z0-9]{6,12}$/,
  PASAPORTE: /^[A-Za-z0-9]{6,12}$/,
  RUC: /^(10|15|17|20)\d{9}$/,
};

/**
 * Con sesión, la hoja trae el correo de la cuenta (se puede cambiar). Solo
 * llena un campo vacío: nunca pisa lo que el consumidor ya escribió.
 */
export function withAccountEmail(form: ComplaintSheetForm, email: string | null | undefined): ComplaintSheetForm {
  const account = (email ?? '').trim();
  return account && !form.email.trim() ? { ...form, email: account } : form;
}

/** Campo → lo que falta corregir (mismas reglas que el API). Vacío = se puede enviar. */
export function complaintFormErrors(f: ComplaintSheetForm): Partial<Record<keyof ComplaintSheetForm, string>> {
  const errors: Partial<Record<keyof ComplaintSheetForm, string>> = {};
  if (!f.fullName.trim()) errors.fullName = 'Escribe tu nombre completo';
  if (!DOCUMENT_PATTERNS[f.documentType].test(f.documentNumber.trim()))
    errors.documentNumber = f.documentType === 'DNI' ? 'El DNI tiene 8 dígitos' : 'Revisa el número de documento';
  if (!f.address.trim()) errors.address = 'Escribe tu domicilio';
  if (!/^\+?\d{6,15}$/.test(f.phone.replace(/[\s-]/g, ''))) errors.phone = 'Revisa tu teléfono';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) errors.email = 'Revisa tu correo';
  if (f.isMinor && !f.guardianName.trim()) errors.guardianName = 'Escribe el nombre de tu padre, madre o apoderado';
  if (f.amount.trim() && !(Number(f.amount) >= 0 && /^\d+(\.\d{1,2})?$/.test(f.amount.trim())))
    errors.amount = 'Escribe el monto en soles, por ejemplo 89.90';
  if (!f.itemDescription.trim()) errors.itemDescription = 'Cuéntanos qué producto o servicio fue';
  if (f.detail.trim().length < 10) errors.detail = 'Cuéntanos un poco más sobre lo que pasó';
  if (f.request.trim().length < 10) errors.request = 'Cuéntanos un poco más sobre lo que pides';
  if (!f.accepted) errors.accepted = 'Confirma que los datos son correctos';
  return errors;
}

/** Cuerpo para el API: limpia espacios y deja en null lo opcional vacío. */
export function toComplaintRequest(f: ComplaintSheetForm) {
  return {
    fullName: f.fullName.trim(),
    documentType: f.documentType,
    documentNumber: f.documentNumber.trim(),
    address: f.address.trim(),
    phone: f.phone.trim(),
    email: f.email.trim(),
    isMinor: f.isMinor,
    guardianName: f.isMinor ? f.guardianName.trim() : null,
    itemType: f.itemType,
    orderCode: f.orderCode.trim() || null,
    amount: f.amount.trim() ? Number(f.amount) : null,
    itemDescription: f.itemDescription.trim(),
    kind: f.kind,
    detail: f.detail.trim(),
    request: f.request.trim(),
  };
}

/** "Vence hoy", "Faltan 3 días hábiles", "Venció hace 2 días hábiles". */
export function dueLabel(daysLeft: number | null): string {
  if (daysLeft === null) return '';
  if (daysLeft === 0) return 'Vence hoy';
  if (daysLeft === 1) return 'Falta 1 día hábil';
  if (daysLeft > 0) return `Faltan ${daysLeft} días hábiles`;
  const late = -daysLeft;
  return `Venció hace ${late} ${late === 1 ? 'día hábil' : 'días hábiles'}`;
}

/** YYYY-MM-DD → DD/MM/YYYY */
export function formatDueDate(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}
