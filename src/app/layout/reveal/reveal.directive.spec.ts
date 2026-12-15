import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RevealDirective } from './reveal.directive';

@Component({
  imports: [RevealDirective],
  template: '<section rsReveal>Hola</section>',
})
class Host {}

describe('RevealDirective', () => {
  it('marks the block and shows it when the browser cannot observe it', async () => {
    const original = (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver;
    delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver;
    try {
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
      const section: HTMLElement = fixture.nativeElement.querySelector('section');
      expect(section.classList).toContain('rs-reveal');
      expect(section.classList).toContain('is-visible');
    } finally {
      if (original) (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = original;
    }
  });
});
