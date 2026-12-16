import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { AccountDeletionStore } from './account-deletion.store';
import { AuthStore } from './auth.store';

const API = environment.apiUrl;
const form = { password: 'clave1234', confirmation: '', code: '' };

describe('AccountDeletionStore: borrar cuenta', () => {
  let store: AccountDeletionStore;
  let auth: AuthStore;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    store = TestBed.inject(AccountDeletionStore);
    auth = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);
    store.load();
    http.expectOne(`${API}/users/me/deletion`).flush({
      confirmWith: 'password',
      word: 'BORRAR',
      twoFactor: false,
      ordersInProgress: 1,
    });
  });

  afterEach(() => http.verify());

  it('con un pedido en curso igual deja borrar, cierra sesión y vuelve al inicio', () => {
    const logout = vi.spyOn(auth, 'logout');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    store.delete(form);
    const req = http.expectOne(`${API}/users/me`);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.body).toEqual({ password: 'clave1234' });
    expect(store.busy()).toBe(true);
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/');
    expect(store.busy()).toBe(false);
  });

  it('si la contraseña está mal muestra el aviso y no cierra sesión', () => {
    const logout = vi.spyOn(auth, 'logout');
    store.delete(form);
    http
      .expectOne(`${API}/users/me`)
      .flush({ status: 400, detail: 'La contraseña no es correcta' }, { status: 400, statusText: 'Bad Request' });

    expect(store.error()).toBe('La contraseña no es correcta');
    expect(logout).not.toHaveBeenCalled();
  });

  it('sin contraseña no envía nada', () => {
    store.delete({ ...form, password: '' });
    http.expectNone(`${API}/users/me`);
  });
});
