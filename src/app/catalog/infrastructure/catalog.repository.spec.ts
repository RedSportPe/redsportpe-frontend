import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { CatalogRepository } from './catalog.repository';
import { NO_PHOTO_URL, ProductResource, mediaUrl } from './product.mapper';
import { Product } from '../domain/product.model';

const API = environment.apiUrl;
const API_ORIGIN = API.replace(/\/api$/, '');

const casaca: ProductResource = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Casaca prueba',
  description: null,
  category: 'Casacas',
  price: 139.9,
  imageUrl: '/api/media/foto-1.jpg',
  images: ['/api/media/foto-1.jpg', 'https://cdn.example.com/foto-2.jpg'],
  published: true,
  featured: false,
  salesCount: 3,
  createdAt: '2026-12-10T15:00:00.000Z',
  variants: [
    { sku: 'C-PR-H-M-NEG-T3', gender: 'H', size: 'M', color: 'NEG', totalStock: 4 },
    { sku: 'C-PR-X-S-AZU-T3', gender: null, size: null, color: null, totalStock: 0 },
  ],
};

describe('CatalogRepository', () => {
  let repository: CatalogRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    repository = TestBed.inject(CatalogRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the published products from the API and fills the gaps', () => {
    let products: Product[] = [];
    repository.getPublishedProducts().subscribe(list => (products = list));
    http.expectOne(`${API}/products`).flush([casaca]);

    const [product] = products;
    expect(product.description).toBe('');
    expect(product.imageUrl).toBe(`${API_ORIGIN}/api/media/foto-1.jpg`);
    expect(product.images).toEqual([
      `${API_ORIGIN}/api/media/foto-1.jpg`,
      'https://cdn.example.com/foto-2.jpg',
    ]);
    expect(product.variants[1]).toEqual({
      sku: 'C-PR-X-S-AZU-T3', gender: 'U', size: '', color: '', totalStock: 0,
    });
  });

  it('shows the "no photo" image when a product has none', () => {
    let products: Product[] = [];
    repository.getPublishedProducts().subscribe(list => (products = list));
    http.expectOne(`${API}/products`).flush([{ ...casaca, imageUrl: null, images: [] }]);

    expect(products[0].imageUrl).toBe(NO_PHOTO_URL);
    expect(products[0].images).toBeUndefined();
    expect(mediaUrl('')).toBe(NO_PHOTO_URL);
  });

  it('finds one product by id', () => {
    let found: Product | undefined;
    repository.getProductById(casaca.id).subscribe(p => (found = p));
    http.expectOne(`${API}/products/${casaca.id}`).flush(casaca);
    expect(found?.name).toBe('Casaca prueba');
  });

  it('answers "not found" for an unknown or malformed id', () => {
    const results: (Product | undefined)[] = [];
    repository.getProductById('no-existe').subscribe(p => results.push(p));
    http.expectOne(`${API}/products/no-existe`)
      .flush({ detail: 'id inválido' }, { status: 400, statusText: 'Bad Request' });
    repository.getProductById(casaca.id).subscribe(p => results.push(p));
    http.expectOne(`${API}/products/${casaca.id}`)
      .flush({ detail: 'no existe' }, { status: 404, statusText: 'Not Found' });

    expect(results).toEqual([undefined, undefined]);
  });

  it('passes a server failure on as an error', () => {
    let failed = false;
    repository.getProductById(casaca.id).subscribe({ error: () => (failed = true) });
    http.expectOne(`${API}/products/${casaca.id}`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    expect(failed).toBe(true);
  });
});
