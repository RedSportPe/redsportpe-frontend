import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { AdminCatalogRepository, toStoredImageUrl } from './admin-catalog.repository';

const API = environment.apiUrl;
const ORIGIN = API.replace(/\/api$/, '');

describe('AdminCatalogRepository', () => {
  let repository: AdminCatalogRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    repository = TestBed.inject(AdminCatalogRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('stores uploaded photos as /api/media paths and leaves https links alone', () => {
    expect(toStoredImageUrl(`${ORIGIN}/api/media/foto.jpg`)).toBe('/api/media/foto.jpg');
    expect(toStoredImageUrl('https://cdn.example.com/x.jpg')).toBe('https://cdn.example.com/x.jpg');
  });

  it('creates with POST and edits with PUT, sending stored photo paths', () => {
    const request = {
      productCode: 'CJCN',
      name: 'Casaca',
      description: 'Prueba',
      category: 'casacas',
      price: 89.9,
      published: true,
      featured: false,
      variants: [],
      imageUrls: [`${ORIGIN}/api/media/foto.jpg`],
      imageColors: [{ color: 'VIN', color2: null }],
    };
    repository.saveProduct(null, request).subscribe();
    const create = http.expectOne(`${API}/admin/products`);
    expect(create.request.method).toBe('POST');
    expect(create.request.body.imageUrls).toEqual(['/api/media/foto.jpg']);

    repository.saveProduct('p-1', request).subscribe();
    const edit = http.expectOne(`${API}/admin/products/p-1`);
    expect(edit.request.method).toBe('PUT');
  });

  it('adjusts stock with the version of each row', () => {
    repository.adjustStock([{ sku: 'RS-1', onHand: 5, version: 3 }]).subscribe();
    const req = http.expectOne(`${API}/admin/inventory`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ items: [{ sku: 'RS-1', onHand: 5, version: 3 }] });
    req.flush([]);
  });

  it('uploads a photo as multipart and returns a full URL with its color', () => {
    let result: { url: string; color: string | null; color2: string | null } | undefined;
    repository.uploadImage(new File(['x'], 'a.jpg', { type: 'image/jpeg' })).subscribe(r => (result = r));
    const req = http.expectOne(`${API}/admin/media`);
    expect(req.request.body instanceof FormData).toBe(true);
    req.flush({ url: '/api/media/abc.jpg', color: 'VIN', color2: 'NEG' });
    expect(result).toEqual({ url: `${ORIGIN}/api/media/abc.jpg`, color: 'VIN', color2: 'NEG' });
  });

  it('asks the color of an API photo and skips outside links', () => {
    const name = '0f8fad5b-d9cb-469f-a165-70867728950e.jpg';
    let found: unknown;
    repository.detectColors(`${ORIGIN}/api/media/${name}`)!.subscribe(r => (found = r));
    http.expectOne(`${API}/admin/media/${name}/colors`).flush({ color: 'NEG', color2: null });
    expect(found).toEqual({ color: 'NEG', color2: null });
    expect(repository.detectColors('https://x.pe/a.jpg')).toBeNull();
  });
});
