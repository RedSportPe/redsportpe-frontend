import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { AdminOrdersStore } from './admin-orders.store';
import { orderResource } from '../infrastructure/order-resource.fixture';

const API = environment.apiUrl;

describe('AdminOrdersStore', () => {
  let store: AdminOrdersStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(AdminOrdersStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function loadOne(): void {
    store.load();
    http.expectOne(`${API}/admin/orders`).flush([orderResource()]);
  }

  it('loads every order and keeps the paid ones apart', () => {
    store.load();
    http.expectOne(`${API}/admin/orders`).flush([
      orderResource(),
      orderResource({ id: 'b', status: 'PAID', paidAt: '2026-12-13T11:00:00.000Z' }),
    ]);
    expect(store.orders().length).toBe(2);
    expect(store.paidOrders().map(o => o.id)).toEqual(['b']);
  });

  it('leaves a counter sale voided at the caja out of the sales', () => {
    store.load();
    http.expectOne(`${API}/admin/orders`).flush([
      orderResource({ id: 'v', method: 'tienda', status: 'CANCELLED', paidAt: '2026-12-15T15:00:00.000Z', voidedAt: '2026-12-15T16:00:00.000Z', voidReason: 'Devolución' }),
      orderResource({ id: 'k', method: 'tienda', status: 'DELIVERED', paidAt: '2026-12-15T15:00:00.000Z' }),
    ]);
    expect(store.paidOrders().map(o => o.id)).toEqual(['k']);
    expect(store.orders()[0].voidReason).toBe('Devolución');
  });

  it('confirms a payment with the Yape security code and amount, and updates the row', () => {
    loadOne();
    let error: string | null = 'sin llamar';
    store.confirmPayment(orderResource().id, '427', null, 84.9, e => (error = e));
    const req = http.expectOne(`${API}/admin/orders/${orderResource().id}/confirm-payment`);
    expect(req.request.body).toEqual({ securityCode: '427', amount: 84.9 });
    req.flush(orderResource({ status: 'PAID', paidAt: '2026-12-13T11:00:00.000Z' }));
    expect(error).toBeNull();
    expect(store.orders()[0].status).toBe('PAID');
  });

  it('passes on the API message when an action fails', () => {
    loadOne();
    let error: string | null = null;
    store.advance(orderResource().id, e => (error = e));
    http
      .expectOne(`${API}/admin/orders/${orderResource().id}/advance`)
      .flush({ status: 409, detail: 'El pedido no está pagado' }, { status: 409, statusText: 'Conflict' });
    expect(error).toBe('El pedido no está pagado');
    expect(store.orders()[0].status).toBe('PENDING');
  });
});
