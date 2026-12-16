import { Component, input } from '@angular/core';
import { TwoFactorSetup } from '../../../domain/two-factor.model';

/** The QR to scan with Google Authenticator, plus the key to type by hand. */
@Component({
  selector: 'app-two-factor-qr',
  template: `
    <ol class="how">
      <li>Abre Google Authenticator en tu celular y toca <strong>+</strong>.</li>
      <li>Elige "Escanear un código QR" y apunta a este código.</li>
      <li>Escribe abajo los 6 números que aparecen para RedSport.</li>
    </ol>
    <img
      class="qr"
      [src]="setup().qrImage"
      alt="Código QR para Google Authenticator"
      width="180"
      height="180"
    />
    <p class="manual">
      ¿No puedes escanear? Elige "Ingresar una clave" y escribe:
      <code>{{ setup().manualKey }}</code>
    </p>
  `,
  styles: `
    :host {
      display: block;
    }
    .how {
      margin: 0 0 0.8rem 1.1rem;
      font-size: 0.85rem;
      color: var(--rs-text-muted);
      line-height: 1.5;
    }
    .qr {
      display: block;
      margin: 0 auto 0.6rem;
      background: #fff; /* the QR needs a white background to be read */
      padding: 8px;
      border-radius: 8px;
    }
    .manual {
      font-size: 0.78rem;
      color: var(--rs-text-muted);
      text-align: center;
    }
    code {
      display: block;
      margin-top: 0.3rem;
      font-size: 0.85rem;
      color: var(--rs-text);
      letter-spacing: 0.05em;
      word-break: break-all;
    }
  `,
})
export class TwoFactorQr {
  readonly setup = input.required<TwoFactorSetup>();
}
