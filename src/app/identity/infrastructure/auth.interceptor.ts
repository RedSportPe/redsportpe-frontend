import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthRepository } from './auth.repository';

/**
 * Pone el JWT (Authorization: Bearer <token>) en cada llamada a NUESTRO API
 * (nunca a otros sitios, como los puentes de impresión). Si el API responde
 * 401 con un token puesto, la sesión venció: se cierra.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authRepo = inject(AuthRepository);
  const token = authRepo.token;

  if (!token || !req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  const authReq = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        authRepo.expireSession();
      }
      return throwError(() => error);
    })
  );
};
