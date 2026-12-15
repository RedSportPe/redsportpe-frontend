import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { StoreLayout } from './store-layout';

describe('StoreLayout', () => {
  let component: StoreLayout;
  let fixture: ComponentFixture<StoreLayout>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [StoreLayout],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(StoreLayout);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('the appearance button switches the store to light and back', async () => {
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('.theme-btn');
    expect(button.getAttribute('aria-label')).toBe('Cambiar a apariencia clara');
    expect(button.querySelector('.moon')).not.toBeNull();

    button.click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(button.getAttribute('aria-label')).toBe('Cambiar a apariencia oscura');
    expect(button.querySelector('.sun')).not.toBeNull();

    button.click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('the appearance button is the last item of the header, right of the sign-in buttons', () => {
    const actions: HTMLElement = fixture.nativeElement.querySelector('.nav-actions');
    expect(actions.lastElementChild?.classList).toContain('theme-btn');
  });

  it('the hamburger opens and closes the mobile menu', () => {
    const menuButton: HTMLButtonElement = fixture.nativeElement.querySelector('.menu-btn');
    const nav: HTMLElement = fixture.nativeElement.querySelector('#store-menu');

    menuButton.click();
    fixture.detectChanges();
    expect(nav.classList).toContain('open');
    expect(menuButton.getAttribute('aria-expanded')).toBe('true');

    menuButton.click();
    fixture.detectChanges();
    expect(nav.classList).not.toContain('open');
  });
});
