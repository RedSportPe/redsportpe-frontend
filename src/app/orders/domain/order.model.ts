import { CartItem } from './cart-item.model';
import { PointsAwarded } from '../../loyalty/domain/loyalty.model';

export type DeliveryMethod = 'motorizado' | 'shalom' | 'tienda';

export const DELIVERY_METHOD_LABELS: Record<DeliveryMethod, string> = {
  motorizado: 'Motorizado (delivery)',
  shalom: 'Shalom (recojo en agencia)',
  tienda: 'Venta en tienda',
};

export type PaymentMethod = 'qr' | 'efectivo' | 'mixto';

/** The API's order states: PENDING waits for payment (QR alive), EXPIRED lost its
 *  QR (renewable), PAID, DELIVERED (last tracking step) and CANCELLED. */
export type OrderStatus = 'PENDING' | 'EXPIRED' | 'PAID' | 'DELIVERED' | 'CANCELLED';

/** Review of a QR payment: the customer reports the 3-digit security code of
 *  their Yape receipt (REVIEW = "Pendiente de confirmar") and the admin confirms
 *  it after seeing the money in her Yape (PAID) or rejects it. */
export type PaymentReviewStatus = 'PENDING' | 'REVIEW' | 'REJECTED' | 'PAID';

export interface PaymentReview {
  status: PaymentReviewStatus;
  operationReference: string | null;
  /** Los 3 dígitos que escribió el cliente (la administradora no lo ve hasta confirmar) */
  securityCode: string | null;
  submittedAt: string | null;
  reviewNote: string | null;
}

/** What the customer needs to pay with Yape or Plin */
export interface PaymentInstructions {
  amount: number;
  recipient: string;
  /** Celular Yape del titular para copiar (null si la tienda no lo configuró) */
  yapePhone: string | null;
  qrImageUrl: string;
  expiresAt: string;
}

export interface ShippingDetails {
  fullName: string;
  phone: string;
  /** DNI de quien recibe (web: de Mi cuenta → Datos de entrega) */
  doc?: string;
  address?: string;    // calle y número
  district?: string;
  province?: string;
  department?: string;
  reference?: string;
  agency?: string;     // shalom: agencia de recojo
}

/** An order is born unpaid with an 8h QR. Payment stamps paidAt, computes the
 *  delivery/dispatch date and credits RedSport points. Tracking then moves
 *  through the 4 steps of its delivery method. */
export interface Order {
  id: string;
  /** Set on orders that come from the API; local (not yet migrated) sales lack it */
  status?: OrderStatus;
  code: string;           // human-friendly, shown to the customer (RS-XXXX)
  userId: string;         // orders belong to an authenticated customer
  items: CartItem[];      // snapshot of the cart at checkout (SKU = Published Language)
  total: number;          // soles, what the QR charges (items + shipping)
  /** Web orders: shipping included in total (0 = free; absent on in-store sales) */
  shippingCost?: number;
  method: DeliveryMethod;
  shipping: ShippingDetails;
  createdAt: string;      // ISO
  qrExpiresAt: string;    // ISO — 8h after the QR was (re)generated
  paidAt?: string;        // ISO — absent while pending payment
  deliveryDate?: string;  // ISO date — motorizado: promised delivery; shalom: dispatch day
  trackingStep: number;   // 0..3 index into TRACKING_STEPS[method]
  /** How it was paid — set when payment confirms (qr online; efectivo only in-store) */
  paymentMethod?: PaymentMethod;
  /** POS cash sales: amount handed by the customer (change = cashReceived - total).
   *  For 'mixto' this is only the CASH portion; the rest was paid via qrAmount. */
  cashReceived?: number;
  /** 'mixto' only: the portion paid via QR/Yape/Plin (cashReceived + qrAmount = total) */
  qrAmount?: number;
  /** Operator who ran the register — printed as "Vendedor" on the receipt */
  sellerName?: string;
  /** POS: which tienda sold it (resolves address/serie for the boleta header) */
  storeCode?: string;
  /** POS: serie-correlativo of the printed boleta, e.g. B001-00000042.
   *  SIMULATED counter until the backend/facturación provider assigns real ones. */
  boletaNumber?: string;
  /** POS: customer's DNI for the boleta ('00000001' = Clientes Varios) */
  customerDoc?: string;
  /** POS "regateo": sum of catalogPrice × qty, before any negotiation.
   *  Present only on in-store sales that used price editing. total < subtotal when discounted. */
  subtotal?: number;
  /** Required whenever subtotal !== total — why the price was negotiated down */
  discountReason?: string;
  /** POS: when the operator voided the sale (same day only); status turns CANCELLED */
  voidedAt?: string;
  /** POS: why the sale was voided */
  voidReason?: string;
  /** Web: tienda que despacha el pedido (sin valor = aún nadie) */
  dispatchStore?: string;
  dispatchTakenAt?: string;
  /** Web: cuándo la tienda lo marcó despachado */
  dispatchedAt?: string;
  /** Web: estado de la revisión del pago (de GET /orders y /admin/orders) */
  paymentStatus?: PaymentReviewStatus;
  /** In-store sales: the Puntos RedSport it gave and to whom (null = none yet) */
  pointsAwarded?: PointsAwarded | null;
}
