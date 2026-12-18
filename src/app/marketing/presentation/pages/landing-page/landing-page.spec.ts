import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { LandingPage } from './landing-page';
import { routes } from '../../../../app.routes';

describe('LandingPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('links to the catalog, WhatsApp and the stand map', () => {
    const fixture = TestBed.createComponent(LandingPage);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const hrefs = Array.from(page.querySelectorAll('a')).map(a => a.getAttribute('href'));

    expect(hrefs).toContain('/catalogo');
    expect(hrefs).toContain('/catalogo?para=M');
    expect(hrefs).toContain('/promos');
    expect(hrefs.some(h => h?.startsWith('https://wa.me/51986537105?text='))).toBe(true);
    expect(page.querySelector('iframe')?.getAttribute('src')).toContain('-12.05854,-77.02784');
    expect(TestBed.inject(Title).getTitle()).toBe('RedSport · Ropa deportiva en Lima');
  });

  it('sends the old /landing-page address to /lp', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/landing-page');
    expect(router.url).toBe('/lp');
  });
});
