import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { CounterSalesStore, CounterSaleInput, toCounterSaleRequest } from './counter-sales.store';
import { CartItem } from '../domain/cart-item.model';
import { orderResource } from '../infrastructure/order-resource.fixture';

const API = environment.apiUrl;

function line(overrides: Partial<CartItem> = {}): CartItem {
  return {
    sku: 'RS-CJCN-H-M-NEG-T3',
    productId: 'p-1',
    name: 'Casaca',
    imageUrl: '',
    size: 'M',
    color: 'NEG',
    catalogPrice: 89.9,
    unitPrice: 89.9,
    quantity: 1,
    maxStock: 5,
    ...overrides,
  };
}

function input(overrides: Partial<CounterSaleInput> = {}): CounterSaleInput {
  return {
    ticket: [line()],
    finalTotal: 89.9,
    ticketTotal: 89.9,
    customerName: '',
    customerDoc: '',
    payment: { method: 'efectivo', cashReceived: 100 },
    discountReason: '',
    ...overrides,
  };
}

describe('toCounterSaleRequest', () => {
  it('sends a plain cash sale without prices, total or QR', () => {
    expect(toCounterSaleRequest(input())).toEqual({
      customerName: null,
      customerDoc: null,
      paymentMethod: 'efectivo',
      cashReceived: 100,
      qrAmount: null,
      total: null,
      discountReason: null,
      items: [{ sku: 'RS-CJCN-H-M-NEG-T3', quantity: 1 }],
    });
  });

  it('sends unitPrice only on negotiated lines and the total only when it was overridden', () => {
    const request = toCounterSaleRequest(
      input({
        ticket: [line({ unitPrice: 70 }), line({ sku: 'RS-X-T3', quantity: 2 })],
        ticketTotal: 249.8,
        finalTotal: 240,
        discountReason: ' Cliente frecuente ',
        payment: { method: 'mixto', cashReceived: 100, qrAmount: 140 },
      })
    );
    expect(request.items).toEqual([
      { sku: 'RS-CJCN-H-M-NEG-T3', quantity: 1, unitPrice: 70 },
      { sku: 'RS-X-T3', quantity: 2 },
    ]);
    expect(request.total).toBe(240);
    expect(request.discountReason).toBe('Cliente frecuente');
    expect(request.qrAmount).toBe(140);
  });

  it('never sends cash on a QR sale', () => {
    const request = toCounterSaleRequest(input({ payment: { method: 'qr', cashReceived: 50 } }));
    expect(request.cashReceived).toBeNull();
    expect(request.qrAmount).toBeNull();
  });
});

describe('CounterSalesStore', () => {
  let store: CounterSalesStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(CounterSalesStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sells, then reads the receipt for the tienda address', () => {
    let address: string | null | undefined;
    store.sell(input(), (error, result) => (address = result?.storeAddress));
    const sale = http.expectOne(`${API}/operator/sales`);
    expect(sale.request.headers.get('Idempotency-Key')).toMatch(/^rs-/);
    const sold = orderResource({ method: 'tienda', status: 'DELIVERED', boletaNumber: 'B003-00000001' });
    sale.flush(sold);
    http.expectOne(`${API}/operator/sales/${sold.id}/receipt`).flush({
      receipt: {
        orderId: sold.id,
        boletaNumber: 'B003-00000001',
        customerName: 'Clientes Varios',
        customerDoc: '00000001',
        amountInWords: 'OCHENTA Y CUATRO CON 90/100 SOLES',
        storeAddress: 'Jr. Montevideo 776',
        printedAt: '2026-12-13T10:00:00.000Z',
        reprintCount: 0,
      },
      order: sold,
    });
    expect(address).toBe('Jr. Montevideo 776');
    expect(store.sales()[0].boletaNumber).toBe('B003-00000001');
  });

  it('retries the same ticket with the same key, so it is never sold twice', () => {
    store.sell(input(), () => {});
    const first = http.expectOne(`${API}/operator/sales`);
    const key = first.request.headers.get('Idempotency-Key');
    first.flush({ status: 503, detail: 'Sin conexión' }, { status: 503, statusText: 'Unavailable' });

    let error: string | null = null;
    store.sell(input(), e => (error = e));
    const retry = http.expectOne(`${API}/operator/sales`);
    expect(retry.request.headers.get('Idempotency-Key')).toBe(key);
    retry.flush({ status: 409, detail: 'Sin stock' }, { status: 409, statusText: 'Conflict' });
    expect(error).toBe('Sin stock');
  });
  it('voids a sale with its reason and replaces it in the list', () => {
    store.load();
    const sold = orderResource({ method: 'tienda', status: 'DELIVERED', paidAt: '2026-12-15T15:00:00.000Z' });
    http.expectOne(`${API}/operator/sales`).flush([sold]);

    let result: string | undefined;
    store.voidSale(sold.id, '  Cliente devolvió la prenda ', (error, order) => (result = order?.voidReason));
    const req = http.expectOne(`${API}/operator/sales/${sold.id}/void`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ reason: 'Cliente devolvió la prenda' });
    req.flush({ ...sold, status: 'CANCELLED', voidedAt: '2026-12-15T16:00:00.000Z', voidReason: 'Cliente devolvió la prenda' });

    expect(result).toBe('Cliente devolvió la prenda');
    expect(store.sales()[0].status).toBe('CANCELLED');
    expect(store.sales().length).toBe(1);
  });

  it('passes on the API message when the void is refused', () => {
    let error: string | null = null;
    store.voidSale('s-1', 'x', e => (error = e));
    http
      .expectOne(`${API}/operator/sales/s-1/void`)
      .flush({ status: 400, detail: 'Solo se puede anular una venta del día' }, { status: 400, statusText: 'Bad Request' });
    expect(error).toBe('Solo se puede anular una venta del día');
  });

  it('reads the tienda regateo cap of this caja', () => {
    store.loadStore();
    http.expectOne(`${API}/operator/store`).flush({ code: 'T1', name: 'Tienda 1', maxDiscountPercent: 10 });
    expect(store.operatorStore()?.maxDiscountPercent).toBe(10);
  });
});
