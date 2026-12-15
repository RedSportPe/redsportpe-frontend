import { DestroyRef, Directive, ElementRef, inject, OnInit } from '@angular/core';

/**
 * Fades a block in and up the first time it enters the screen (rsReveal).
 * Styles live in styles.scss (.rs-reveal / .is-visible). Without
 * IntersectionObserver (old browsers, tests) the block is simply shown.
 */
@Directive({ selector: '[rsReveal]' })
export class RevealDirective implements OnInit {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const node: HTMLElement = this.el.nativeElement;
    node.classList.add('rs-reveal');

    if (typeof IntersectionObserver === 'undefined') {
      node.classList.add('is-visible');
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            node.classList.add('is-visible');
            observer.disconnect();
          }
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(node);
    this.destroyRef.onDestroy(() => observer.disconnect());
  }
}
