import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { PromotionsRepository, PromotionResource } from './promotions.repository';

const API = environment.apiUrl;

function promo(overrides: Partial<PromotionResource> = {}): PromotionResource {
  return {
    id: 'pr-1',
    productId: 'p-1',
    discountAmount: 10,
    endsAt: null,
    maxUnits: null,
    unitsSold: 0,
    reservedUnits: 0,
    cancelled: false,
    active: true,
    version: 1,
    ...overrides,
  };
}

describe('PromotionsRepository (admin)', () => {
  let repository: PromotionsRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    repository = TestBed.inject(PromotionsRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists the admin promotions without the cancelled ones', () => {
    let ids: string[] = [];
    repository.getAdminPromotions().subscribe(list => (ids = list.map(p => p.id)));
    http.expectOne(`${API}/admin/promotions`).flush([promo(), promo({ id: 'pr-2', cancelled: true })]);
    expect(ids).toEqual(['pr-1']);
  });

  it('creates a promotion sending null for the optional limits', () => {
    repository.create({ productId: 'p-1', discountAmount: 10 }).subscribe();
    const req = http.expectOne(`${API}/admin/promotions`);
    expect(req.request.body).toEqual({ productId: 'p-1', discountAmount: 10, endsAt: null, maxUnits: null });
    req.flush(promo());
  });
});
