import { Component, input, signal } from '@angular/core';

/** One-time backup codes: shown once, to write down or copy. */
@Component({
  selector: 'app-recovery-codes-list',
  template: `
    <p class="intro">
      Guarda estos códigos en un lugar seguro (anotados o en tus notas). Cada uno sirve
      <strong>una sola vez</strong> para entrar si pierdes tu celular. No los volverás a ver.
    </p>
    <ul class="codes">
      @for (code of codes(); track code) {
        <li>{{ code }}</li>
      }
    </ul>
    <button type="button" class="copy" (click)="copy()">
      {{ copied() ? 'Copiados' : 'Copiar los códigos' }}
    </button>
  `,
  styles: `
    :host {
      display: block;
    }
    .intro {
      font-size: 0.85rem;
      color: var(--rs-text-muted);
      margin-bottom: 0.8rem;
    }
    .codes {
      list-style: none;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.4rem 1rem;
      padding: 0.8rem;
      margin: 0 0 0.6rem;
      border: 1px dashed var(--rs-border);
      border-radius: 8px;
      font-family: 'IBM Plex Mono', monospace;
      font-size: 0.9rem;
      color: var(--rs-text);
      text-align: center;
    }
    .copy {
      background: transparent;
      border: 1px solid var(--rs-border);
      color: var(--rs-text-muted);
      font-size: 0.8rem;
      padding: 0.35rem 0.8rem;
      border-radius: 6px;
      &:hover {
        border-color: var(--rs-red);
        color: var(--rs-text);
      }
    }
  `,
})
export class RecoveryCodesList {
  readonly codes = input.required<string[]>();
  readonly copied = signal(false);

  copy(): void {
    void navigator.clipboard?.writeText(this.codes().join('\n')).then(() => this.copied.set(true));
  }
}
