import { environment } from '../../../environments/environment';

/**
 * ¿La tienda vende por la web? Mientras el pago con QR se termina, es false:
 * sin carrito ni pago, y quien pide el carrito ve el aviso "Aún en construcción".
 * Se cambia en src/environments (onlineSalesOpen).
 */
export const ONLINE_SALES_OPEN: boolean = environment.onlineSalesOpen;
