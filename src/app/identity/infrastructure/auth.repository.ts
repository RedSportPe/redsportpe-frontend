import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, Subject, map, catchError, throwError, switchMap, forkJoin, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { User, UserRole } from '../domain/user.model';
import { DeliveryInfo, DeliveryInfoInput } from '../domain/delivery-info.model';
import { SignInResult } from '../domain/two-factor.model';

const API_URL = environment.apiUrl;

/** Respuesta de POST /auth/sign-in y /auth/google */
export interface AuthenticatedUserResponse {
  id: string;
  name: string;
  email: string;
  role: string;
  points: number;
  storeCode: string | null;
  provider: string;
  createdAt: string;
  token: string;
}

/** POST /auth/sign-in cuando la cuenta tiene verificación en dos pasos */
interface TwoFactorChallengeResponse {
  twoFactor: 'required' | 'setup';
  challengeToken: string;
  email: string;
}

/** Respuesta de GET /users/me */
interface AccountResponse {
  id: string;
  name: string;
  email: string;
  role: string;
  points: number;
  storeCode: string | null;
}

/** Respuesta de GET/PUT /users/me/delivery-info */
interface DeliveryResponse {
  method: string | null;
  phone: string | null;
  dni: string | null;
  ubigeo: string | null;
  department: string | null;
  province: string | null;
  district: string | null;
  address: string | null;
  reference: string | null;
  agencyId: string | null;
  agency: string | null;
  complete: boolean;
}

/**
 * Habla con /api/auth y /api/users/me. La sesión (token + datos del usuario)
 * vive en sessionStorage: sobrevive a recargar la página y se borra al cerrar
 * la pestaña.
 */
@Injectable({ providedIn: 'root' })
export class AuthRepository {
  private http = inject(HttpClient);

  private readonly TOKEN_KEY = 'redsport_token';
  private readonly USER_KEY = 'redsport_user';

  get token(): string | null {
    return sessionStorage.getItem(this.TOKEN_KEY);
  }

  /** El usuario guardado en esta pestaña (para pintar la sesión al recargar) */
  get savedUser(): User | null {
    if (!this.token) return null;
    try {
      const raw = sessionStorage.getItem(this.USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }

  saveUser(user: User): void {
    sessionStorage.setItem(this.USER_KEY, JSON.stringify(user));
  }

  clearSession(): void {
    sessionStorage.removeItem(this.TOKEN_KEY);
    sessionStorage.removeItem(this.USER_KEY);
  }

  private readonly expired = new Subject<void>();
  /** Avisa cuando el API rechaza el token (venció o ya no es válido) */
  readonly sessionExpired$ = this.expired.asObservable();

  /** Llamado por el interceptor ante un 401 con token puesto */
  expireSession(): void {
    if (!this.token) return;
    this.clearSession();
    this.expired.next();
  }

  /** POST /auth/sign-in: entra directo, o pide el código de Google Authenticator */
  login(email: string, password: string): Observable<SignInResult> {
    return this.http
      .post<AuthenticatedUserResponse | TwoFactorChallengeResponse>(`${API_URL}/auth/sign-in`, {
        email: email.trim().toLowerCase(),
        password,
      })
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(
            () =>
              new Error(
                error.status === 401 || error.status === 400
                  ? 'Correo o contraseña incorrectos.'
                  : messageFrom(error),
              ),
          ),
        ),
        switchMap((response) =>
          'twoFactor' in response
            ? of<SignInResult>({
                kind: 'two-factor',
                status: response.twoFactor,
                challengeToken: response.challengeToken,
                email: response.email,
              })
            : this.startSession(response).pipe(
                map((user) => ({ kind: 'session', user }) as SignInResult),
              ),
        ),
      );
  }

  /** POST /auth/sign-up (crea un cliente) y luego inicia sesión con lo mismo */
  register(name: string, email: string, password: string): Observable<SignInResult> {
    const cleanEmail = email.trim().toLowerCase();
    return this.http
      .post(`${API_URL}/auth/sign-up`, { name: name.trim(), email: cleanEmail, password })
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(
            () =>
              new Error(
                error.status === 409
                  ? 'Este correo ya está registrado. Inicia sesión.'
                  : messageFrom(error),
              ),
          ),
        ),
        switchMap(() => this.login(cleanEmail, password)),
      );
  }

  /** POST /auth/google con la credencial que entrega el botón de Google */
  loginWithGoogle(credential: string): Observable<User> {
    return this.http.post<AuthenticatedUserResponse>(`${API_URL}/auth/google`, { credential }).pipe(
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFrom(error, 'No pudimos entrar con Google.'))),
      ),
      switchMap((response) => this.startSession(response)),
    );
  }

  /** GET /users/me: puntos, tienda y datos de entrega al día (al recargar la página) */
  refresh(saved: User): Observable<User> {
    return forkJoin([
      this.http.get<AccountResponse>(`${API_URL}/users/me`),
      this.loadDeliveryInfo(),
    ]).pipe(
      map(([account, deliveryInfo]) => {
        const user: User = {
          ...saved,
          name: account.name,
          email: account.email,
          role: account.role as UserRole,
          points: Number(account.points ?? 0),
          storeCode: account.storeCode ?? undefined,
          deliveryInfo,
        };
        this.saveUser(user);
        return user;
      }),
    );
  }

  /** PUT /users/me: change your own name (the API refuses it for a store cashier) */
  rename(name: string): Observable<string> {
    return this.http.put<AccountResponse>(`${API_URL}/users/me`, { name: name.trim() }).pipe(
      map((account) => account.name),
      catchError((error: HttpErrorResponse) =>
        throwError(() => new Error(messageFrom(error, 'No pudimos guardar tu nombre.'))),
      ),
    );
  }

  /** PUT /users/me/password: needs the current password (204) */
  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http
      .put<void>(`${API_URL}/users/me/password`, { currentPassword, newPassword })
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFrom(error, 'No pudimos cambiar tu contraseña.'))),
        ),
      );
  }

  /** POST /auth/password/forgot (204 always: the API never says whether the email exists) */
  forgotPassword(email: string): Observable<void> {
    return this.http
      .post<void>(`${API_URL}/auth/password/forgot`, { email: email.trim().toLowerCase() })
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFrom(error, 'No pudimos enviar el correo.')))
        )
      );
  }

  /** POST /auth/password/reset (204): the token from the email link + the new password */
  resetPassword(token: string, password: string): Observable<void> {
    return this.http
      .post<void>(`${API_URL}/auth/password/reset`, { token, password })
      .pipe(
        catchError((error: HttpErrorResponse) =>
          throwError(() => new Error(messageFrom(error, 'No pudimos cambiar tu contraseña.')))
        )
      );
  }

  /** PUT /users/me/delivery-info */
  saveDeliveryInfo(input: DeliveryInfoInput): Observable<DeliveryInfo> {
    return this.http
      .put<DeliveryResponse>(`${API_URL}/users/me/delivery-info`, {
        method: input.method,
        phone: input.phone,
        dni: input.dni,
        ubigeo: input.ubigeo,
        address: input.address,
        reference: input.reference,
        agencyId: input.method === 'shalom' ? input.agencyId : null,
      })
      .pipe(
        map(toDeliveryInfo),
        catchError((error: HttpErrorResponse) =>
          throwError(
            () => new Error(messageFrom(error, 'No pudimos guardar tus datos de entrega.')),
          ),
        ),
      );
  }

  /** Guarda el token y arma el usuario (también tras el segundo paso del login) */
  startSession(response: AuthenticatedUserResponse): Observable<User> {
    sessionStorage.setItem(this.TOKEN_KEY, response.token);
    return this.loadDeliveryInfo().pipe(
      map((deliveryInfo) => {
        const user: User = {
          id: response.id,
          name: response.name,
          email: response.email,
          provider: response.provider === 'google' ? 'google' : 'email',
          role: response.role as UserRole,
          points: Number(response.points ?? 0),
          createdAt: response.createdAt,
          storeCode: response.storeCode ?? undefined,
          deliveryInfo,
        };
        this.saveUser(user);
        return user;
      }),
    );
  }

  /** GET /users/me/delivery-info (vacío si aún no compró) */
  private loadDeliveryInfo(): Observable<DeliveryInfo | undefined> {
    return this.http.get<DeliveryResponse | null>(`${API_URL}/users/me/delivery-info`).pipe(
      map((response) => (response ? toDeliveryInfo(response) : undefined)),
      catchError(() => of(undefined)),
    );
  }
}

function toDeliveryInfo(r: DeliveryResponse): DeliveryInfo {
  const method = r.method === 'motorizado' || r.method === 'shalom' ? r.method : null;
  return {
    method,
    phone: r.phone ?? '',
    dni: r.dni ?? null,
    ubigeo: r.ubigeo ?? null,
    department: r.department ?? null,
    province: r.province ?? null,
    district: r.district ?? null,
    address: r.address ?? null,
    reference: r.reference ?? null,
    agencyId: r.agencyId ?? null,
    agency: r.agency ?? null,
    complete: r.complete === true,
  };
}

/** Saca el mensaje del API ({ detail }) o uno genérico si no hay conexión */
export function messageFrom(
  error: HttpErrorResponse,
  fallback = 'Algo salió mal. Inténtalo de nuevo.',
): string {
  if (error.status === 0) return 'No hay conexión con el servidor. Inténtalo en un momento.';
  const detail = (error.error as { detail?: unknown } | null)?.detail;
  return typeof detail === 'string' && detail.trim() ? detail : fallback;
}
