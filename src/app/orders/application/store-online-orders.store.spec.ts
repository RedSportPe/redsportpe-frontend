import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { StoreOnlineOrdersStore } from './store-online-orders.store';

const API = environment.apiUrl;

describe('StoreOnlineOrdersStore', () => {
  let store: StoreOnlineOrdersStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(StoreOnlineOrdersStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the tienda’s web orders and counts the units to prepare', () => {
    store.load();
    http.expectOne(`${API}/operator/online-orders`).flush([
      {
        id: 'o-1', code: 'RS-1', method: 'motorizado', paidAt: '2026-12-15T15:00:00Z',
        deliveryDate: '2026-12-16', trackingStep: 0,
        shipping: { fullName: 'Ana', phone: '999', address: 'Av. 1', district: 'Lince', agency: null },
        storeTotal: 100, otherStores: ['T3'],
        items: [{ sku: 'RS-CJCN-H-L-ROJ-T1', productName: 'Conjunto', imageUrl: null, quantity: 2, unitPrice: 50 }],
      },
    ]);
    expect(store.orders().length).toBe(1);
    expect(store.orders()[0].shipping.agency).toBeUndefined();
    expect(store.orders()[0].items[0].imageUrl).toBe('/images/sin-foto.svg');
    expect(store.unitsToPrepare()).toBe(2);
    expect(store.loading()).toBe(false);
  });

  it('shows the API’s message when the list fails', () => {
    store.load();
    http.expectOne(`${API}/operator/online-orders`).flush(
      { status: 403, detail: 'No tienes una tienda activa asignada' },
      { status: 403, statusText: 'Forbidden' },
    );
    expect(store.error()).toBe('No tienes una tienda activa asignada');
  });
});
