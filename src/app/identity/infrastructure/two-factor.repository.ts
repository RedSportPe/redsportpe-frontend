import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { User } from '../domain/user.model';
import { TwoFactorSetup, TwoFactorStatus } from '../domain/two-factor.model';
import { AuthRepository, AuthenticatedUserResponse, messageFrom } from './auth.repository';

const API_URL = environment.apiUrl;

/**
 * Verificación en dos pasos (Google Authenticator).
 * - Login: /auth/two-factor/* con el pase temporal que dio /auth/sign-in.
 * - Mi cuenta: /users/me/two-factor/* con la sesión.
 */
@Injectable({ providedIn: 'root' })
export class TwoFactorRepository {
  private http = inject(HttpClient);
  private auth = inject(AuthRepository);

  // ── Login (segundo paso) ──

  /** POST /auth/two-factor/verify: código de la app o de respaldo → sesión */
  verify(challengeToken: string, code: string): Observable<User> {
    return this.http
      .post<AuthenticatedUserResponse>(`${API_URL}/auth/two-factor/verify`, {
        challengeToken,
        code: code.trim(),
      })
      .pipe(
        catchError(fail('El código no es correcto.')),
        switchMap((response) => this.auth.startSession(response)),
      );
  }

  /** POST /auth/two-factor/setup: QR para la administradora que aún no la activó */
  setupWithChallenge(challengeToken: string): Observable<TwoFactorSetup> {
    return this.http
      .post<TwoFactorSetup>(`${API_URL}/auth/two-factor/setup`, { challengeToken })
      .pipe(catchError(fail('No pudimos preparar el código QR.')));
  }

  /** POST /auth/two-factor/activate: primer código de la app → sesión + códigos de respaldo */
  activateWithChallenge(
    challengeToken: string,
    code: string,
  ): Observable<{ user: User; recoveryCodes: string[] }> {
    return this.http
      .post<AuthenticatedUserResponse & { recoveryCodes: string[] }>(
        `${API_URL}/auth/two-factor/activate`,
        { challengeToken, code: code.trim() },
      )
      .pipe(
        catchError(fail('El código no es correcto.')),
        switchMap((response) =>
          this.auth
            .startSession(response)
            .pipe(map((user) => ({ user, recoveryCodes: response.recoveryCodes }))),
        ),
      );
  }

  // ── Mi cuenta ──

  /** GET /users/me/two-factor */
  status(): Observable<TwoFactorStatus> {
    return this.http
      .get<TwoFactorStatus>(`${API_URL}/users/me/two-factor`)
      .pipe(catchError(fail('No pudimos leer tu verificación en dos pasos.')));
  }

  /** POST /users/me/two-factor/setup */
  setup(): Observable<TwoFactorSetup> {
    return this.http
      .post<TwoFactorSetup>(`${API_URL}/users/me/two-factor/setup`, {})
      .pipe(catchError(fail('No pudimos preparar el código QR.')));
  }

  /** POST /users/me/two-factor/activate → códigos de respaldo */
  activate(code: string): Observable<string[]> {
    return this.http
      .post<{ recoveryCodes: string[] }>(`${API_URL}/users/me/two-factor/activate`, {
        code: code.trim(),
      })
      .pipe(
        map((r) => r.recoveryCodes),
        catchError(fail('El código no es correcto.')),
      );
  }

  /** POST /users/me/two-factor/disable (204): contraseña + código */
  disable(password: string, code: string): Observable<void> {
    return this.http
      .post<void>(`${API_URL}/users/me/two-factor/disable`, { password, code: code.trim() })
      .pipe(catchError(fail('No pudimos apagar la verificación.')));
  }

  /** POST /users/me/two-factor/recovery-codes → códigos nuevos (los viejos dejan de servir) */
  regenerateRecoveryCodes(code: string): Observable<string[]> {
    return this.http
      .post<{ recoveryCodes: string[] }>(`${API_URL}/users/me/two-factor/recovery-codes`, {
        code: code.trim(),
      })
      .pipe(
        map((r) => r.recoveryCodes),
        catchError(fail('No pudimos crear códigos nuevos.')),
      );
  }
}

function fail(fallback: string) {
  return (error: HttpErrorResponse) => throwError(() => new Error(messageFrom(error, fallback)));
}
