import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Lo mínimo que usamos de Google Identity Services (accounts.google.com/gsi/client) */
interface GoogleIdentity {
  accounts: {
    id: {
      initialize(config: {
        client_id: string;
        callback: (response: { credential: string }) => void;
      }): void;
      renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
    };
  };
}

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

/**
 * Dibuja el botón oficial "Continuar con Google". Google devuelve una
 * credencial (ID token) que el API verifica en POST /auth/google.
 * Sin googleClientId en el environment, el botón no se muestra.
 */
@Injectable({ providedIn: 'root' })
export class GoogleSignInService {
  readonly enabled = environment.googleClientId.trim() !== '';

  private loading?: Promise<GoogleIdentity>;

  async renderButton(parent: HTMLElement, onCredential: (credential: string) => void): Promise<void> {
    const google = await this.load();
    google.accounts.id.initialize({
      client_id: environment.googleClientId,
      callback: response => onCredential(response.credential),
    });
    google.accounts.id.renderButton(parent, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      locale: 'es',
      width: Math.min(parent.clientWidth || 320, 400),
    });
  }

  private load(): Promise<GoogleIdentity> {
    const existing = (window as unknown as { google?: GoogleIdentity }).google;
    if (existing?.accounts?.id) return Promise.resolve(existing);
    this.loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        const google = (window as unknown as { google?: GoogleIdentity }).google;
        if (google?.accounts?.id) resolve(google);
        else reject(new Error('Google no respondió.'));
      };
      script.onerror = () => {
        this.loading = undefined;
        reject(new Error('No pudimos cargar el botón de Google.'));
      };
      document.head.appendChild(script);
    });
    return this.loading;
  }
}
