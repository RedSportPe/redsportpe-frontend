import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { PromotionsRepository } from './promotions.repository';
import { Promotion } from '../domain/promotion.model';
import { remainingPromoUnits } from '../domain/promotion-rules';

describe('PromotionsRepository', () => {
  it('reads today\'s promotions and counts units held by unpaid orders as taken', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const repository = TestBed.inject(PromotionsRepository);
    const http = TestBed.inject(HttpTestingController);

    let promotions: Promotion[] = [];
    repository.getPromotions().subscribe(list => (promotions = list));
    http.expectOne(`${environment.apiUrl}/promotions`).flush([
      {
        id: 'p1', productId: 'prod-1', discountAmount: 39.9, endsAt: '2026-12-31',
        maxUnits: 10, unitsSold: 3, reservedUnits: 2,
        cancelled: false, active: true, version: 1,
      },
      {
        id: 'p2', productId: 'prod-2', discountAmount: 10, endsAt: null,
        maxUnits: null, unitsSold: 0, reservedUnits: 0,
        cancelled: false, active: true, version: 0,
      },
    ]);
    http.verify();

    expect(promotions[0]).toEqual({
      id: 'p1', productId: 'prod-1', discountAmount: 39.9,
      endsAt: '2026-12-31', maxUnits: 10, unitsSold: 5,
    });
    expect(remainingPromoUnits(promotions[0])).toBe(5);
    expect(promotions[1].endsAt).toBeUndefined();
    expect(remainingPromoUnits(promotions[1])).toBeNull();
  });
});
