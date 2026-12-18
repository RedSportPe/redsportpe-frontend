import { Component, computed, input } from '@angular/core';

/** A round color dot; two-tone garments show both colors split on the diagonal
 *  (vino con negro). */
@Component({
  selector: 'app-color-dot',
  template: `<span class="dot" [class]="'dot ' + size()" [style.background]="background()"></span>`,
  styles: `
    :host { display: inline-flex; flex-shrink: 0; }
    .dot {
      display: inline-block;
      border-radius: 50%;
      box-shadow: inset 0 0 0 1px rgba(128, 128, 128, 0.55);
    }
    .sm { width: 14px; height: 14px; }
    .md { width: 20px; height: 20px; }
    .lg { width: 28px; height: 28px; }
  `,
})
export class ColorDot {
  readonly hex = input.required<string>();
  readonly hex2 = input<string | null>(null);
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  readonly background = computed(() => {
    const second = this.hex2();
    return second
      ? `linear-gradient(135deg, ${this.hex()} 0 50%, ${second} 50% 100%)`
      : this.hex();
  });
}
