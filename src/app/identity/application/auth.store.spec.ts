import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { authInterceptor } from '../infrastructure/auth.interceptor';
import { AuthStore } from './auth.store';

const API = environment.apiUrl;

const adminSession = {
  id: 'a1',
  name: 'Rosa',
  email: 'rosa@redsportperu.store',
  role: 'admin',
  points: 0,
  storeCode: null,
  provider: 'email',
  createdAt: '2026-12-01T10:00:00.000Z',
  token: 'tok-admin',
};

describe('AuthStore: verificación en dos pasos', () => {
  let store: AuthStore;
  let http: HttpTestingController;
  let navigated: string[];

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    store = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);
    navigated = [];
    const router = TestBed.inject(Router);
    router.navigateByUrl = ((url: string) => {
      navigated.push(url);
      return Promise.resolve(true);
    }) as Router['navigateByUrl'];
    store.openModal('login');
  });

  afterEach(() => http.verify());

  it('pide el código y solo entra cuando el código es correcto', () => {
    store.login('rosa@redsportperu.store', 'clave1234');
    http
      .expectOne(`${API}/auth/sign-in`)
      .flush({ twoFactor: 'required', challengeToken: 'pase-1', email: 'rosa@redsportperu.store' });

    expect(store.step()).toBe('code');
    expect(store.isAuthenticated()).toBe(false);
    expect(store.modalOpen()).toBe(true);

    store.verifyTwoFactor('12');
    expect(store.error()).toContain('6 números');

    store.verifyTwoFactor('123 456');
    const verify = http.expectOne(`${API}/auth/two-factor/verify`);
    expect(verify.request.body).toEqual({ challengeToken: 'pase-1', code: '123 456' });
    verify.flush(
      { detail: 'El código no es correcto' },
      { status: 401, statusText: 'Unauthorized' },
    );
    expect(store.error()).toBe('El código no es correcto');
    expect(store.step()).toBe('code');

    store.verifyTwoFactor('654321');
    http.expectOne(`${API}/auth/two-factor/verify`).flush(adminSession);
    http.expectOne(`${API}/users/me/delivery-info`).flush(null);

    expect(store.currentUser()?.role).toBe('admin');
    expect(store.modalOpen()).toBe(false);
    expect(store.step()).toBe('credentials');
    expect(navigated).toEqual(['/admin']);
  });

  it('la administradora sin activar escanea el QR, ve sus códigos y luego entra', () => {
    store.login('rosa@redsportperu.store', 'clave1234');
    http
      .expectOne(`${API}/auth/sign-in`)
      .flush({ twoFactor: 'setup', challengeToken: 'pase-2', email: 'rosa@redsportperu.store' });
    http
      .expectOne(`${API}/auth/two-factor/setup`)
      .flush({
        manualKey: 'ABCD EFGH',
        otpauthUrl: 'otpauth://totp/x',
        qrImage: 'data:image/png;base64,x',
      });

    expect(store.step()).toBe('setup');
    expect(store.twoFactorSetup()?.manualKey).toBe('ABCD EFGH');

    store.activateTwoFactor('123456');
    http
      .expectOne(`${API}/auth/two-factor/activate`)
      .flush({ ...adminSession, recoveryCodes: ['AAAA-BBBB', 'CCCC-DDDD'] });
    http.expectOne(`${API}/users/me/delivery-info`).flush(null);

    expect(store.step()).toBe('backup-codes');
    expect(store.recoveryCodes()).toEqual(['AAAA-BBBB', 'CCCC-DDDD']);
    expect(store.isAuthenticated()).toBe(false);

    store.finishSignIn();
    expect(store.currentUser()?.id).toBe('a1');
    expect(store.modalOpen()).toBe(false);
    expect(navigated).toEqual(['/admin']);
  });

  it('cerrar el modal con los códigos en pantalla igual deja entrar (la sesión ya se abrió)', () => {
    store.login('rosa@redsportperu.store', 'clave1234');
    http
      .expectOne(`${API}/auth/sign-in`)
      .flush({ twoFactor: 'setup', challengeToken: 'pase-3', email: 'rosa@redsportperu.store' });
    http
      .expectOne(`${API}/auth/two-factor/setup`)
      .flush({ manualKey: 'K', otpauthUrl: 'otpauth://totp/x', qrImage: 'data:,' });
    store.activateTwoFactor('123456');
    http
      .expectOne(`${API}/auth/two-factor/activate`)
      .flush({ ...adminSession, recoveryCodes: ['AAAA-BBBB'] });
    http.expectOne(`${API}/users/me/delivery-info`).flush(null);

    store.closeModal();
    expect(store.isAuthenticated()).toBe(true);
    expect(store.modalOpen()).toBe(false);
  });

  it('Volver regresa al correo y contraseña', () => {
    store.login('rosa@redsportperu.store', 'clave1234');
    http
      .expectOne(`${API}/auth/sign-in`)
      .flush({ twoFactor: 'required', challengeToken: 'pase-4', email: 'rosa@redsportperu.store' });
    store.backToCredentials();
    expect(store.step()).toBe('credentials');
    store.verifyTwoFactor('123456'); // no pass anymore: nothing is sent
  });
});
