import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HomeHero } from './home-hero';

describe('HomeHero', () => {
  it('shows the campaign title, the shop button and the moving band', async () => {
    await TestBed.configureTestingModule({
      imports: [HomeHero],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(HomeHero);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('h1')?.textContent).toContain('esfuerzo');
    expect(el.querySelector('a.rs-btn-primary')?.getAttribute('href')).toBe('/catalogo');
    // Two copies of the words so the band loops without a gap
    expect(el.querySelectorAll('.ticker-track span:not(.spark)').length).toBe(
      fixture.componentInstance.tickerWords.length * 2,
    );
  });
});
