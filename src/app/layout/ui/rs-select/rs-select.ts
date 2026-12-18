import {
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ColorDot } from '../../../catalog/presentation/components/color-dot/color-dot';

/** One choice of the list. `hex` paints a color dot before the label;
 *  `action` marks an entry that opens something ("+ Agregar tipo nuevo…"). */
export interface RsSelectOption {
  value: string;
  label: string;
  /** Small gray text after the label, e.g. the code "(CJ)" */
  hint?: string;
  hex?: string;
  hex2?: string | null;
  action?: boolean;
}

let nextId = 0;

/** A drop-down that looks like the rest of the panel (no native gray select):
 *  a field-sized button that opens a list under it. Keyboard: ↑ ↓ to move,
 *  Enter to pick, Escape to close. */
@Component({
  selector: 'rs-select',
  imports: [ColorDot],
  templateUrl: './rs-select.html',
  styleUrl: './rs-select.scss',
})
export class RsSelect {
  readonly options = input.required<RsSelectOption[]>();
  readonly value = input<string | null>(null);
  readonly placeholder = input('Elige una opción');
  readonly disabled = input(false);
  readonly ariaLabel = input<string | null>(null);
  /** Smaller look, for lists inside cards */
  readonly compact = input(false);
  readonly valueChange = output<string>();

  private host = inject(ElementRef<HTMLElement>);
  readonly listId = `rs-select-${nextId++}`;
  readonly open = signal(false);
  readonly active = signal(0);

  readonly selected = computed(() => this.options().find(o => o.value === this.value() && !o.action) ?? null);

  toggle(): void {
    if (this.disabled()) return;
    if (this.open()) {
      this.open.set(false);
      return;
    }
    const index = this.options().findIndex(o => o.value === this.value());
    this.active.set(Math.max(0, index));
    this.open.set(true);
  }

  pick(option: RsSelectOption): void {
    this.open.set(false);
    if (option.value !== this.value() || option.action) this.valueChange.emit(option.value);
  }

  onKeydown(event: KeyboardEvent): void {
    if (this.disabled()) return;
    const last = this.options().length - 1;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!this.open()) {
          this.toggle();
          return;
        }
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.active.update(i => Math.min(last, Math.max(0, i + step)));
        break;
      }
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (this.open()) {
          const option = this.options()[this.active()];
          if (option) this.pick(option);
        } else {
          this.toggle();
        }
        break;
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          event.stopPropagation();
          this.open.set(false);
        }
        break;
      case 'Tab':
        this.open.set(false);
        break;
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }
}
