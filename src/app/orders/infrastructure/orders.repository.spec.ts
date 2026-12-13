import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { OrdersRepository, toOrder } from './orders.repository';
import { orderResource } from './order-resource.fixture';
import { Order, PaymentReview } from '../domain/order.model';

const API = environment.apiUrl;

describe('OrdersRepository', () => {
  let repository: OrdersRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    repository = TestBed.inject(OrdersRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('maps an API order: size and color come from the SKU, nulls become empty', () => {
    const order = toOrder(orderResource());
    expect(order.status).toBe('PENDING');
    expect(order.items[0].size).toBe('M');
    expect(order.items[0].color).toBe('NEG');
    expect(order.items[0].name).toBe('Casaca prueba');
    expect(order.items[0].imageUrl).toBe('/images/sin-foto.svg');
    expect(order.paidAt).toBeUndefined();
    expect(order.shipping.agency).toBeUndefined();
  });

  it('sends the checkout with its Idempotency-Key and only SKUs and units', () => {
    let created: Order | undefined;
    repository
      .checkout(
        {
          method: 'motorizado',
          shipping: { fullName: 'Rosa', phone: '987654321', address: 'Av. Sol 1', district: 'Lince' },
          items: [{ sku: 'RS-CJCN-H-M-NEG-T3', quantity: 1 }],
        },
        'rs-clave-12345678'
      )
      .subscribe(order => (created = order));

    const req = http.expectOne(`${API}/orders`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe('rs-clave-12345678');
    expect(req.request.body.items).toEqual([{ sku: 'RS-CJCN-H-M-NEG-T3', quantity: 1 }]);
    expect(req.request.body.agency).toBeNull();
    req.flush(orderResource());
    expect(created?.code).toBe('RS-0001');
  });

  it('reports the operation number and reads where the review stands', () => {
    const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    repository.submitPayment(id, '12345678').subscribe();
    const submit = http.expectOne(`${API}/orders/${id}/payment-submission`);
    expect(submit.request.body).toEqual({ operationReference: '12345678' });
    submit.flush(orderResource());

    let review: PaymentReview | undefined;
    repository.payment(id).subscribe(r => (review = r));
    http.expectOne(`${API}/orders/${id}/payment`).flush({
      orderId: id,
      status: 'REVIEW',
      operationReference: '12345678',
      amount: 84.9,
      submittedAt: '2026-12-13T11:00:00.000Z',
      confirmedAt: null,
      reviewNote: null,
    });
    expect(review?.status).toBe('REVIEW');
    expect(review?.operationReference).toBe('12345678');
  });
});
