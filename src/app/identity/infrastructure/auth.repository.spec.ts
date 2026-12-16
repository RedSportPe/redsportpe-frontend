import { Injectable, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { AuthRepository } from './auth.repository';
import { authInterceptor } from './auth.interceptor';
import { User } from '../domain/user.model';
import { SignInResult } from '../domain/two-factor.model';

const API = environment.apiUrl;

/** Makes a plain GET outside our API (like the print bridges do) */
@Injectable({ providedIn: 'root' })
class OtherSiteClient {
  private http = inject(HttpClient);
  get(url: string): void {
    this.http.get(url).subscribe();
  }
}

const signedIn = {
  id: 'u1',
  name: 'Ana',
  email: 'ana@prueba.local',
  role: 'customer',
  points: 12.5,
  storeCode: null,
  provider: 'email',
  createdAt: '2026-12-01T10:00:00.000Z',
  token: 'tok-1',
};

describe('AuthRepository', () => {
  let repo: AuthRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    repo = TestBed.inject(AuthRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('login guarda el token, trae los datos de entrega y arma el usuario', () => {
    let user: User | undefined;
    repo
      .login(' Ana@Prueba.Local ', 'clave1234')
      .subscribe((r) => (user = r.kind === 'session' ? r.user : undefined));

    const signIn = http.expectOne(`${API}/auth/sign-in`);
    expect(signIn.request.body).toEqual({ email: 'ana@prueba.local', password: 'clave1234' });
    signIn.flush(signedIn);

    const delivery = http.expectOne(`${API}/users/me/delivery-info`);
    expect(delivery.request.headers.get('Authorization')).toBe('Bearer tok-1');
    delivery.flush({
      method: 'motorizado',
      phone: '987654321',
      dni: '12345678',
      ubigeo: '150116',
      department: 'Lima',
      province: 'Lima',
      district: 'Lince',
      address: 'Av. Lima 1',
      reference: null,
      agencyId: null,
      agency: null,
      complete: true,
    });

    expect(user).toEqual({
      id: 'u1',
      name: 'Ana',
      email: 'ana@prueba.local',
      provider: 'email',
      role: 'customer',
      points: 12.5,
      createdAt: '2026-12-01T10:00:00.000Z',
      storeCode: undefined,
      deliveryInfo: {
        method: 'motorizado',
        phone: '987654321',
        dni: '12345678',
        ubigeo: '150116',
        department: 'Lima',
        province: 'Lima',
        district: 'Lince',
        address: 'Av. Lima 1',
        reference: null,
        agencyId: null,
        agency: null,
        complete: true,
      },
    });
    expect(repo.token).toBe('tok-1');
    expect(repo.savedUser?.id).toBe('u1');
  });

  it('login de una cuenta con verificación en dos pasos pide el código sin abrir sesión', () => {
    let result: SignInResult | undefined;
    repo.login('admin@prueba.local', 'clave1234').subscribe((r) => (result = r));
    http
      .expectOne(`${API}/auth/sign-in`)
      .flush({ twoFactor: 'required', challengeToken: 'pase-1', email: 'admin@prueba.local' });

    expect(result).toEqual({
      kind: 'two-factor',
      status: 'required',
      challengeToken: 'pase-1',
      email: 'admin@prueba.local',
    });
    expect(repo.token).toBeNull();
  });

  it('login con clave equivocada da un mensaje claro', () => {
    let message = '';
    repo
      .login('ana@prueba.local', 'mala')
      .subscribe({ error: (e: Error) => (message = e.message) });
    http
      .expectOne(`${API}/auth/sign-in`)
      .flush({ detail: 'x' }, { status: 401, statusText: 'Unauthorized' });
    expect(message).toBe('Correo o contraseña incorrectos.');
    expect(repo.token).toBeNull();
  });

  it('register crea la cuenta y luego entra con la misma clave', () => {
    let user: User | undefined;
    repo
      .register(' Ana ', 'ana@prueba.local', 'clave1234')
      .subscribe((r) => (user = r.kind === 'session' ? r.user : undefined));

    const signUp = http.expectOne(`${API}/auth/sign-up`);
    expect(signUp.request.body).toEqual({
      name: 'Ana',
      email: 'ana@prueba.local',
      password: 'clave1234',
    });
    signUp.flush({ id: 'u1', name: 'Ana', email: 'ana@prueba.local', role: 'customer' });

    http.expectOne(`${API}/auth/sign-in`).flush(signedIn);
    http.expectOne(`${API}/users/me/delivery-info`).flush(null);

    expect(user?.deliveryInfo).toBeUndefined();
    expect(user?.points).toBe(12.5);
  });

  it('register con correo repetido avisa que inicie sesión', () => {
    let message = '';
    repo
      .register('Ana', 'ana@prueba.local', 'clave1234')
      .subscribe({ error: (e: Error) => (message = e.message) });
    http
      .expectOne(`${API}/auth/sign-up`)
      .flush({ detail: 'Email ya registrado' }, { status: 409, statusText: 'Conflict' });
    expect(message).toBe('Este correo ya está registrado. Inicia sesión.');
  });

  it('muestra el detalle que manda el API', () => {
    let message = '';
    repo
      .register('Ana', 'ana@prueba.local', 'corta')
      .subscribe({ error: (e: Error) => (message = e.message) });
    http
      .expectOne(`${API}/auth/sign-up`)
      .flush(
        { status: 400, detail: 'password: debe tener entre 8 y 72 caracteres' },
        { status: 400, statusText: 'Bad Request' },
      );
    expect(message).toBe('password: debe tener entre 8 y 72 caracteres');
  });

  it('Google manda la credencial y guarda la cuenta como Google', () => {
    let user: User | undefined;
    repo.loginWithGoogle('id-token').subscribe((u) => (user = u));
    const google = http.expectOne(`${API}/auth/google`);
    expect(google.request.body).toEqual({ credential: 'id-token' });
    google.flush({ ...signedIn, provider: 'google' });
    http.expectOne(`${API}/users/me/delivery-info`).flush(null);
    expect(user?.provider).toBe('google');
  });

  it('un 401 con sesión abierta cierra la sesión', () => {
    sessionStorage.setItem('redsport_token', 'viejo');
    let expired = false;
    repo.sessionExpired$.subscribe(() => (expired = true));
    repo.saveDeliveryInfo({ method: 'motorizado', phone: '987654321', dni: '12345678', ubigeo: '150122', address: 'Av. Sol 1', reference: '', agencyId: null }).subscribe({ error: () => {} });
    http
      .expectOne(`${API}/users/me/delivery-info`)
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(expired).toBe(true);
    expect(repo.token).toBeNull();
  });

  it('no manda el token a otros sitios (puentes de impresión)', () => {
    sessionStorage.setItem('redsport_token', 'tok-1');
    TestBed.inject(OtherSiteClient).get('http://localhost:3000/api/print/boleta');
    const req = http.expectOne('http://localhost:3000/api/print/boleta');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });
});
