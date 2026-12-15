import { Order } from './order.model';
import { isVoided } from './counter-sale-void';

/** What the caja must hold at closing, split by how the money came in */
export interface CashClosing {
  /** Valid sales (voided ones apart) */
  count: number;
  /** Cash in the drawer: efectivo sales plus the cash part of mixto sales */
  cash: number;
  /** Money that came by QR Yape/Plin: QR sales plus the QR part of mixto sales */
  qr: number;
  /** cash + qr */
  total: number;
  byMethod: { efectivo: number; qr: number; mixto: number };
  voidedCount: number;
  voidedAmount: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Sums the sales the caja shows (already filtered by day) for the closing.
 *  cashReceived on an efectivo sale includes the change, so the drawer counts
 *  the sale's total, never what the customer handed over. */
export function cashClosing(sales: Order[]): CashClosing {
  const closing: CashClosing = {
    count: 0,
    cash: 0,
    qr: 0,
    total: 0,
    byMethod: { efectivo: 0, qr: 0, mixto: 0 },
    voidedCount: 0,
    voidedAmount: 0,
  };
  for (const sale of sales) {
    if (isVoided(sale)) {
      closing.voidedCount++;
      closing.voidedAmount += sale.total;
      continue;
    }
    closing.count++;
    if (sale.paymentMethod === 'mixto') {
      const qr = sale.qrAmount ?? 0;
      closing.qr += qr;
      closing.cash += sale.total - qr;
      closing.byMethod.mixto++;
    } else if (sale.paymentMethod === 'efectivo') {
      closing.cash += sale.total;
      closing.byMethod.efectivo++;
    } else {
      closing.qr += sale.total;
      closing.byMethod.qr++;
    }
  }
  closing.cash = round(closing.cash);
  closing.qr = round(closing.qr);
  closing.total = round(closing.cash + closing.qr);
  closing.voidedAmount = round(closing.voidedAmount);
  return closing;
}
