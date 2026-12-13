import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { OrdersStore } from './orders.store';
import { AuthStore } from '../../identity/application/auth.store';
import { AgentsStore } from '../../identity/application/agents.store';
import { orderResource } from '../infrastructure/order-resource.fixture';

const API = environment.apiUrl;
type FakeUser = { id: string; role: string } | null;

describe('OrdersStore', () => {
  let store: OrdersStore;
  let http: HttpTestingController;
  let currentUser: ReturnType<typeof signal<FakeUser>>;
  let reloadProfile: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sessionStorage.clear();
    currentUser = signal<FakeUser>(null);
    reloadProfile = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthStore, useValue: { currentUser, reloadProfile } },
        { provide: AgentsStore, useValue: { byCode: () => undefined } },
      ],
    });
    store = TestBed.inject(OrdersStore);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });

  afterEach(() => http.verify());

  function signIn(): void {
    currentUser.set({ id: 'u-1', role: 'customer' });
    TestBed.tick();
  }

  it('reads the customer orders on sign-in and splits paid from unpaid', () => {
    signIn();
    http.expectOne(`${API}/orders`).flush([
      orderResource({ id: 'o-1', code: 'RS-1' }),
      orderResource({ id: 'o-2', code: 'RS-2', status: 'PAID', paidAt: '2026-12-13T11:00:00.000Z' }),
      orderResource({ id: 'o-3', code: 'RS-3', status: 'CANCELLED' }),
    ]);

    expect(store.unpaidOrders().map(o => o.code)).toEqual(['RS-1']);
    expect(store.paidOrders().map(o => o.code)).toEqual(['RS-2']);
  });

  it('forgets the orders when the customer signs out', () => {
    signIn();
    http.expectOne(`${API}/orders`).flush([orderResource()]);
    currentUser.set(null);
    TestBed.tick();
    expect(store.allOrders()).toEqual([]);
  });

  it('places an order through the API and keeps it in the list', () => {
    signIn();
    http.expectOne(`${API}/orders`).flush([]);

    let error: string | null = 'pendiente';
    store.placeOrder(
      [{ sku: 'RS-CJCN-H-M-NEG-T3', productId: 'p-1', name: 'Casaca', imageUrl: '', size: 'M', color: 'NEG', catalogPrice: 89.9, unitPrice: 84.9, quantity: 1, maxStock: 3 }],
      'motorizado',
      { fullName: 'Rosa', phone: '987654321', address: 'Av. Sol 1', district: 'Lince' },
      'rs-clave-12345678',
      e => (error = e)
    );
    http.expectOne(`${API}/orders`).flush(orderResource({ id: 'o-9', code: 'RS-9' }));

    expect(error).toBeNull();
    expect(store.unpaidOrders().map(o => o.code)).toEqual(['RS-9']);
  });

  it('shows the API reason when the order cannot be created', () => {
    signIn();
    http.expectOne(`${API}/orders`).flush([]);

    let error: string | null = null;
    store.placeOrder(
      [{ sku: 'X-1', productId: 'p', name: 'X', imageUrl: '', size: 'M', color: 'NEG', catalogPrice: 1, unitPrice: 1, quantity: 1, maxStock: 1 }],
      'shalom',
      { fullName: 'Rosa', phone: '987654321', agency: 'Lima' },
      'rs-clave-12345678',
      e => (error = e)
    );
    http
      .expectOne(`${API}/orders`)
      .flush({ status: 409, detail: 'Stock insuficiente' }, { status: 409, statusText: 'Conflict' });
    expect(error).toBe('Stock insuficiente');
  });

  it('refreshes the order and the points once the store confirms the payment', () => {
    signIn();
    http.expectOne(`${API}/orders`).flush([orderResource({ id: 'o-1' })]);

    store.paymentReview('o-1', () => {});
    http.expectOne(`${API}/orders/o-1/payment`).flush({
      orderId: 'o-1', status: 'PAID', operationReference: '123', amount: 84.9,
      submittedAt: null, confirmedAt: '2026-12-13T12:00:00.000Z', reviewNote: null,
    });
    http
      .expectOne(`${API}/orders/o-1`)
      .flush(orderResource({ id: 'o-1', status: 'PAID', paidAt: '2026-12-13T12:00:00.000Z' }));

    expect(store.paidOrders().length).toBe(1);
    expect(reloadProfile).toHaveBeenCalled();
  });

  it('removes a cancelled order from the unpaid list', () => {
    signIn();
    http.expectOne(`${API}/orders`).flush([orderResource({ id: 'o-1' })]);

    store.deleteUnpaidOrder('o-1');
    const req = http.expectOne(`${API}/orders/o-1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(orderResource({ id: 'o-1', status: 'CANCELLED' }));

    expect(store.unpaidOrders()).toEqual([]);
  });
});
