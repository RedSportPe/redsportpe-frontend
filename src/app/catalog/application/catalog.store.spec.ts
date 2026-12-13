import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { CatalogStore } from './catalog.store';
import { AuthStore } from '../../identity/application/auth.store';
import { colorLabel } from '../domain/product-filtering';

const API = environment.apiUrl;
type FakeUser = { id: string } | null;

describe('CatalogStore', () => {
  let store: CatalogStore;
  let http: HttpTestingController;
  let currentUser: ReturnType<typeof signal<FakeUser>>;

  beforeEach(() => {
    currentUser = signal<FakeUser>(null);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthStore, useValue: { currentUser } },
      ],
    });
    store = TestBed.inject(CatalogStore);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });

  afterEach(() => http.verify());

  function signIn(id: string): void {
    currentUser.set({ id });
    TestBed.tick();
  }

  it('loads the catalog together with the color names', () => {
    store.loadCatalog();
    http.expectOne(`${API}/catalog-metadata/colors`).flush([{ code: 'JAD', label: 'Jade' }]);
    http.expectOne(`${API}/products`).flush([]);
    expect(store.loading()).toBe(false);
    expect(colorLabel('JAD')).toBe('Jade');
  });

  it('still shows the catalog when the colors fail', () => {
    store.loadCatalog();
    http.expectOne(`${API}/catalog-metadata/colors`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    http.expectOne(`${API}/products`).flush([]);
    expect(store.loading()).toBe(false);
  });

  it('asks for no favorites without a session', () => {
    http.expectNone(`${API}/favorites`);
    expect(store.favoritesCount()).toBe(0);
  });

  it('loads the favorites on sign-in and forgets them on sign-out', () => {
    signIn('u1');
    http.expectOne(`${API}/favorites`).flush(['a', 'b']);
    expect(store.isFavorite('a')).toBe(true);
    expect(store.favoritesCount()).toBe(2);

    currentUser.set(null);
    TestBed.tick();
    expect(store.favoritesCount()).toBe(0);
  });

  it('does not reload the favorites when the same session is refreshed', () => {
    signIn('u1');
    http.expectOne(`${API}/favorites`).flush(['a']);
    signIn('u1'); // a new user object with the same id
    http.expectNone(`${API}/favorites`);
    expect(store.isFavorite('a')).toBe(true);
  });

  it('saves a heart in the account', () => {
    signIn('u1');
    http.expectOne(`${API}/favorites`).flush([]);

    store.toggleFavorite('a');
    expect(store.isFavorite('a')).toBe(true);
    const add = http.expectOne(`${API}/favorites/a`);
    expect(add.request.method).toBe('PUT');
    add.flush(null, { status: 204, statusText: 'No Content' });

    store.toggleFavorite('a');
    expect(store.isFavorite('a')).toBe(false);
    const remove = http.expectOne(`${API}/favorites/a`);
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null, { status: 204, statusText: 'No Content' });
    expect(store.isFavorite('a')).toBe(false);
  });

  it('puts the heart back when the API refuses it', () => {
    signIn('u1');
    http.expectOne(`${API}/favorites`).flush([]);

    store.toggleFavorite('a');
    http.expectOne(`${API}/favorites/a`)
      .flush({ detail: 'no publicado' }, { status: 404, statusText: 'Not Found' });
    expect(store.isFavorite('a')).toBe(false);
  });
});
