import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { authInterceptor } from './auth.interceptor';
import { AuthRepository } from './auth.repository';
import { TwoFactorRepository } from './two-factor.repository';

const API = environment.apiUrl;

describe('TwoFactorRepository (Mi cuenta)', () => {
  let repo: TwoFactorRepository;
  let auth: AuthRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    sessionStorage.setItem('redsport_token', 'tok-1');
    sessionStorage.setItem('redsport_user', JSON.stringify({ id: 'u1' }));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    repo = TestBed.inject(TwoFactorRepository);
    auth = TestBed.inject(AuthRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('activa con el primer código y devuelve los códigos de respaldo', () => {
    let codes: string[] = [];
    repo.activate(' 123456 ').subscribe((c) => (codes = c));
    const req = http.expectOne(`${API}/users/me/two-factor/activate`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer tok-1');
    expect(req.request.body).toEqual({ code: '123456' });
    req.flush({ recoveryCodes: ['AAAA-BBBB'] });
    expect(codes).toEqual(['AAAA-BBBB']);
  });

  it('un código equivocado al apagarla no cierra la sesión', () => {
    let message = '';
    repo.disable('clave1234', '000000').subscribe({ error: (e: Error) => (message = e.message) });
    http
      .expectOne(`${API}/users/me/two-factor/disable`)
      .flush({ detail: 'El código no es correcto' }, { status: 400, statusText: 'Bad Request' });
    expect(message).toBe('El código no es correcto');
    expect(auth.token).toBe('tok-1');
  });
});
