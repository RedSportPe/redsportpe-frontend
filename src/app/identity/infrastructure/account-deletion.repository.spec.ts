import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { authInterceptor } from './auth.interceptor';
import { AccountDeletionRepository } from './account-deletion.repository';

const API = environment.apiUrl;

describe('AccountDeletionRepository', () => {
  let repo: AccountDeletionRepository;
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
    repo = TestBed.inject(AccountDeletionRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pregunta si puede borrar y qué pedirle', () => {
    let inProgress: number | undefined;
    repo.check().subscribe((c) => (inProgress = c.ordersInProgress));
    const req = http.expectOne(`${API}/users/me/deletion`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer tok-1');
    req.flush({ confirmWith: 'password', word: 'BORRAR', twoFactor: false, ordersInProgress: 1 });
    expect(inProgress).toBe(1);
  });

  it('borra con DELETE /users/me y manda la contraseña en el cuerpo', () => {
    let done = false;
    repo.delete({ password: 'clave1234' }).subscribe(() => (done = true));
    const req = http.expectOne(`${API}/users/me`);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.body).toEqual({ password: 'clave1234' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('muestra el motivo del API cuando no se puede (contraseña mal)', () => {
    let message = '';
    repo.delete({ password: 'clave1234' }).subscribe({ error: (e: Error) => (message = e.message) });
    http
      .expectOne(`${API}/users/me`)
      .flush({ status: 400, detail: 'La contraseña no es correcta' }, { status: 400, statusText: 'Bad Request' });
    expect(message).toBe('La contraseña no es correcta');
  });
});
