import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { CartStore, restoreCartItems } from './cart.store';
import { AuthStore } from '../../identity/application/auth.store';
import { Product } from '../../catalog/domain/product.model';

const API = environment.apiUrl;
type FakeUser = { id: string; role: string } | null;

const product = {
  id: 'p-1',
  name: 'Casaca prueba',
  price: 100,
  imageUrl: '/images/sin-foto.svg',
  variants: [
    { sku: 'RS-CJ-H-M-NEG-T3', gender: 'H', size: 'M', color: 'NEG', totalStock: 2 },
    { sku: 'RS-CJ-H-L-NEG-T3', gender: 'H', size: 'L', color: 'NEG', totalStock: 0 },
  ],
} as unknown as Product;

const item = {
  sku: 'RS-CJ-H-M-NEG-T3', productId: 'p-1', name: 'Casaca prueba', imageUrl: '',
  size: 'M', color: 'NEG', catalogPrice: 100, unitPrice: 100, maxStock: 2,
};

describe('restoreCartItems', () => {
  it('rebuilds saved lines with today price, promo and stock limit', () => {
    const items = restoreCartItems(
      [
        { sku: 'RS-CJ-H-M-NEG-T3', quantity: 5 },
        { sku: 'RS-CJ-H-L-NEG-T3', quantity: 1 },   // out of stock: dropped
        { sku: 'NO-EXISTE', quantity: 1 },           // gone from the catalog: dropped
      ],
      [product],
      [{ id: 'pr', productId: 'p-1', discountAmount: 10 } as never]
    );
    expect(items.length).toBe(1);
    expect(items[0].quantity).toBe(2);
    expect(items[0].name).toBe('Casaca prueba');
    expect(items[0].unitPrice).toBe(90);
  });
});

describe('CartStore', () => {
  let store: CartStore;
  let http: HttpTestingController;
  let currentUser: ReturnType<typeof signal<FakeUser>>;

  beforeEach(() => {
    sessionStorage.clear();
    currentUser = signal<FakeUser>(null);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthStore, useValue: { currentUser } },
      ],
    });
    store = TestBed.inject(CartStore);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });

  afterEach(() => http.verify());

  function signIn(): void {
    currentUser.set({ id: 'u-1', role: 'customer' });
    TestBed.tick();
  }

  it('keeps the cart in the tab session for visitors', () => {
    store.addItem(item);
    TestBed.tick();
    expect(JSON.parse(sessionStorage.getItem('redsport_cart') ?? '[]').length).toBe(1);
  });

  it('saves what a visitor chose into the account when they sign in', () => {
    store.addItem(item, 2);
    TestBed.tick();
    signIn();
    const req = http.expectOne(`${API}/cart`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ items: [{ sku: 'RS-CJ-H-M-NEG-T3', quantity: 2 }] });
    req.flush([]);
  });

  it('brings back the cart saved in the account when this one is empty', () => {
    signIn();
    http.expectOne(r => r.method === 'GET' && r.url === `${API}/cart`).flush([
      { id: 'c-1', userId: 'u-1', sku: 'RS-CJ-H-M-NEG-T3', quantity: 1 },
    ]);
    http.expectOne(`${API}/products`).flush([
      {
        id: 'p-1', name: 'Casaca prueba', description: null, category: 'Casacas', price: 100,
        imageUrl: null, images: [], published: true, featured: false, salesCount: 0,
        createdAt: '2026-12-10T15:00:00.000Z',
        variants: [{ sku: 'RS-CJ-H-M-NEG-T3', gender: 'H', size: 'M', color: 'NEG', totalStock: 2 }],
      },
    ]);
    http.expectOne(`${API}/promotions`).flush([]);
    TestBed.tick();

    expect(store.items().map(i => i.sku)).toEqual(['RS-CJ-H-M-NEG-T3']);
    // The restored cart is written back once (same content)
    http.expectOne(r => r.method === 'PUT' && r.url === `${API}/cart`).flush([]);
  });

  it('empties this screen when the customer signs out', () => {
    signIn();
    http.expectOne(`${API}/cart`).flush([]);
    store.addItem(item);
    TestBed.tick();
    http.expectOne(r => r.method === 'PUT').flush([]);

    currentUser.set(null);
    TestBed.tick();
    expect(store.items()).toEqual([]);
  });
});
