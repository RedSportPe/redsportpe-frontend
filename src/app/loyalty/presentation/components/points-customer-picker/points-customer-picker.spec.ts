import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../../../environments/environment';
import { PointsCustomerPicker } from './points-customer-picker';

describe('PointsCustomerPicker', () => {
  function setup() {
    TestBed.configureTestingModule({
      imports: [PointsCustomerPicker],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(PointsCustomerPicker);
    fixture.detectChanges();
    return { picker: fixture.componentInstance, http: TestBed.inject(HttpTestingController) };
  }

  it('busca por celular y elige solo al único cliente encontrado', () => {
    const { picker, http } = setup();
    picker.query.set('+51 987 654 321');
    picker.search();
    const req = http.expectOne(r => r.url === `${environment.apiUrl}/loyalty/customers`);
    expect(req.request.params.get('query')).toBe('987654321');
    req.flush([{ id: 'u-1', name: 'Fab*** San***', email: 'fa***@gmail.com', phone: '9*****321' }]);
    expect(picker.selected()?.id).toBe('u-1');
  });

  it('no llama al API si no es un correo ni un celular', () => {
    const { picker, http } = setup();
    picker.query.set('fabian');
    picker.search();
    http.expectNone(`${environment.apiUrl}/loyalty/customers`);
    expect(picker.error()).toContain('correo completo');
  });
});
