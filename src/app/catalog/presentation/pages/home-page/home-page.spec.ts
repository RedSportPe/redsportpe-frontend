import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { HomePage } from './home-page';

describe('HomePage', () => {
  let component: HomePage;
  let fixture: ComponentFixture<HomePage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(HomePage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the hero and one category tile per "Para" option', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.hero h1')?.textContent).toContain('esfuerzo');

    const tiles = Array.from(el.querySelectorAll<HTMLAnchorElement>('.category-tile'));
    expect(tiles.map(t => t.querySelector('h3')?.textContent?.trim())).toEqual([
      'Hombre', 'Mujer', 'Niño', 'Niña',
    ]);
    expect(tiles[1].getAttribute('href')).toBe('/catalogo?para=M');
  });

  it('does not link to an empty WhatsApp invite while none is set up', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('a.rs-btn-whatsapp')).toBeNull();
    expect(el.querySelector('.rs-btn-whatsapp.disabled')?.textContent).toContain('Muy pronto');
  });
});
