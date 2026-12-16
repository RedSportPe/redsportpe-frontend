import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { DeleteAccountDialog } from './delete-account-dialog';

const API = environment.apiUrl;

describe('DeleteAccountDialog', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeleteAccountDialog],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  it('explica en simple qué se pierde y avisa del pedido en curso', async () => {
    const fixture = TestBed.createComponent(DeleteAccountDialog);
    fixture.detectChanges();
    http.expectOne(`${API}/users/me/deletion`).flush({
      confirmWith: 'word',
      word: 'BORRAR',
      twoFactor: true,
      ordersInProgress: 1,
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('¿Deseas borrar tu cuenta?');
    expect(text).toContain('Mis pedidos');
    expect(text).toContain('Puntos RedSport');
    expect(text).toContain('desde cero con tu correo');
    expect(text).toContain('Tienes 1 pedido en curso');
    expect(text).toContain('Escribe BORRAR para confirmar');
    expect(text).toContain('Google Authenticator');

    const del = (fixture.nativeElement as HTMLElement).querySelector('.delete-btn') as HTMLButtonElement;
    expect(del.disabled).toBe(true);
  });

  it('Escape lo cierra', () => {
    const fixture = TestBed.createComponent(DeleteAccountDialog);
    let closed = false;
    fixture.componentInstance.closed.subscribe(() => (closed = true));
    fixture.detectChanges();
    http.expectOne(`${API}/users/me/deletion`);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closed).toBe(true);
  });
});
