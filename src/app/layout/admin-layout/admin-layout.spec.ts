import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { AdminLayout } from './admin-layout';

@Component({ template: '' })
class EmptyPage {}

describe('AdminLayout', () => {
  let component: AdminLayout;
  let fixture: ComponentFixture<AdminLayout>;
  let host: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminLayout],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'admin/productos', component: EmptyPage },
          { path: 'admin/pedidos', component: EmptyPage },
        ]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminLayout);
    component = fixture.componentInstance;
    host = fixture.nativeElement;
    await fixture.whenStable();
  });

  const menuButton = () => host.querySelector<HTMLButtonElement>('.menu-btn')!;
  const sidebar = () => host.querySelector<HTMLElement>('#admin-sidebar')!;

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('starts with the phone menu closed and a labelled button', () => {
    expect(component.menuOpen()).toBe(false);
    expect(menuButton().getAttribute('aria-label')).toBe('Abrir menú');
    expect(menuButton().getAttribute('aria-expanded')).toBe('false');
    expect(sidebar().classList).not.toContain('open');
  });

  it('opens and closes the menu with the button', async () => {
    menuButton().click();
    await fixture.whenStable();
    expect(sidebar().classList).toContain('open');
    expect(menuButton().getAttribute('aria-label')).toBe('Cerrar menú');
    expect(menuButton().getAttribute('aria-expanded')).toBe('true');
    expect(host.querySelector('.backdrop')).not.toBeNull();

    menuButton().click();
    await fixture.whenStable();
    expect(sidebar().classList).not.toContain('open');
  });

  it('closes when tapping outside (backdrop)', async () => {
    component.toggleMenu();
    await fixture.whenStable();
    host.querySelector<HTMLElement>('.backdrop')!.click();
    await fixture.whenStable();
    expect(component.menuOpen()).toBe(false);
    expect(host.querySelector('.backdrop')).toBeNull();
  });

  it('closes with Escape', async () => {
    component.toggleMenu();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(component.menuOpen()).toBe(false);
  });

  it('closes after choosing an option (any navigation)', async () => {
    component.toggleMenu();
    await TestBed.inject(Router).navigateByUrl('/admin/pedidos');
    expect(component.menuOpen()).toBe(false);
  });
});
