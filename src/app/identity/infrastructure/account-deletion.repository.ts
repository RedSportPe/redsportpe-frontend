import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AccountDeletionCheck } from '../domain/account-deletion.model';
import { messageFrom } from './auth.repository';

const API_URL = environment.apiUrl;

/** Borrar la cuenta del cliente: GET /users/me/deletion y DELETE /users/me. */
@Injectable({ providedIn: 'root' })
export class AccountDeletionRepository {
  private http = inject(HttpClient);

  check(): Observable<AccountDeletionCheck> {
    return this.http
      .get<AccountDeletionCheck>(`${API_URL}/users/me/deletion`)
      .pipe(catchError(fail('No pudimos revisar tu cuenta. Inténtalo de nuevo.')));
  }

  /** 204 = la cuenta ya no existe; quien llame cierra la sesión. */
  delete(body: { password?: string; confirmation?: string; code?: string }): Observable<void> {
    return this.http
      .delete<void>(`${API_URL}/users/me`, { body })
      .pipe(catchError(fail('No pudimos borrar tu cuenta. Inténtalo de nuevo.')));
  }
}

function fail(fallback: string) {
  return (error: HttpErrorResponse) => throwError(() => new Error(messageFrom(error, fallback)));
}
