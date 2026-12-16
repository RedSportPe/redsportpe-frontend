import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TeamMember } from '../domain/team-member.model';
import { messageFrom } from './auth.repository';

const API_URL = environment.apiUrl;

/** Shape of POST /api/users (UserResource) */
interface UserResponse {
  id: string;
  name: string;
  email: string;
  role: string;
}

/** Talks to /api/users for the admin's "Equipo" page. */
@Injectable({ providedIn: 'root' })
export class TeamRepository {
  private http = inject(HttpClient);

  /** GET /api/users/admins */
  getAdmins(): Observable<TeamMember[]> {
    return this.http
      .get<TeamMember[]>(`${API_URL}/users/admins`)
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFrom(error, 'No pudimos cargar el equipo.'))),
        ),
      );
  }

  /** POST /api/users with role 'admin' */
  createAdmin(data: { name: string; email: string; password: string }): Observable<TeamMember> {
    return this.http
      .post<UserResponse>(`${API_URL}/users`, {
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        password: data.password,
        role: 'admin',
      })
      .pipe(
        map((r) => ({
          id: r.id,
          name: r.name,
          email: r.email,
          createdAt: new Date().toISOString(),
          twoFactor: false,
        })),
        catchError((error: HttpErrorResponse) =>
          throwError(
            () =>
              new Error(
                error.status === 409
                  ? 'Ya existe una cuenta con ese correo.'
                  : messageFrom(error, 'No pudimos crear la cuenta.'),
              ),
          ),
        ),
      );
  }

  /** DELETE /api/users/:id/two-factor (204): she lost her phone and backup codes */
  resetTwoFactor(id: string): Observable<void> {
    return this.http
      .delete<void>(`${API_URL}/users/${id}/two-factor`)
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFrom(error, 'No pudimos reiniciar la verificación.'))),
        ),
      );
  }
}
