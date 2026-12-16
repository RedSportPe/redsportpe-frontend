import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthStore } from './auth.store';

const API = environment.apiUrl;

describe('AuthStore: recuperar contraseña', () => {
  let store: AuthStore;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    store = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);
    store.openModal('forgot');
  });

  afterEach(() => http.verify());

  it('pide el enlace y muestra el mismo aviso exista o no la cuenta', () => {
    store.requestPasswordReset(' Ana@Prueba.Local ');
    const req = http.expectOne(`${API}/auth/password/forgot`);
    expect(req.request.body).toEqual({ email: 'ana@prueba.local' });
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(store.notice()).toContain('Si hay una cuenta con ese correo');
    expect(store.error()).toBeNull();
    expect(store.loading()).toBe(false);
  });

  it('no envía nada con un correo mal escrito', () => {
    store.requestPasswordReset('ana@');
    expect(store.error()).toBe('Ingresa un correo válido.');
  });

  it('cambia la contraseña con el token del enlace', () => {
    let result: string | null | undefined;
    store.resetPassword('t'.repeat(43), 'NuevaClave123', e => (result = e));
    const req = http.expectOne(`${API}/auth/password/reset`);
    expect(req.request.body).toEqual({ token: 't'.repeat(43), password: 'NuevaClave123' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(result).toBeNull();
  });

  it('un enlace vencido muestra el mensaje del API', () => {
    let result: string | null | undefined;
    store.resetPassword('t'.repeat(43), 'NuevaClave123', e => (result = e));
    http
      .expectOne(`${API}/auth/password/reset`)
      .flush({ detail: 'El enlace no es válido o ya venció.' }, { status: 400, statusText: 'Bad Request' });
    expect(result).toBe('El enlace no es válido o ya venció.');
  });

  it('pide 8 caracteres antes de llamar al API', () => {
    let result: string | null | undefined;
    store.resetPassword('t'.repeat(43), 'corta', e => (result = e));
    expect(result).toContain('8 caracteres');
  });
});
