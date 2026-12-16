import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { ChangePasswordCard } from './change-password-card';

describe('ChangePasswordCard', () => {
  let component: ChangePasswordCard;
  let fixture: ComponentFixture<ChangePasswordCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChangePasswordCard],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ChangePasswordCard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('opens the form with Guardar off until every rule passes', () => {
    component.start();
    fixture.detectChanges();
    const save = fixture.nativeElement.querySelector('.save-btn') as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    component.current.set('vieja123');
    component.next.set('nueva123');
    component.repeat.set('nueva123');
    fixture.detectChanges();
    expect(save.disabled).toBe(false);
  });

  it('Cancelar closes the form without saving', () => {
    component.start();
    component.cancel();
    expect(component.open()).toBe(false);
    expect(component.changed()).toBe(false);
  });
});
