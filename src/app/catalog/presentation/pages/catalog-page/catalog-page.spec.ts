import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { CatalogPage } from './catalog-page';
import { CatalogStore } from '../../../application/catalog.store';

describe('CatalogPage', () => {
  let component: CatalogPage;
  let fixture: ComponentFixture<CatalogPage>;

  async function create(queryParams: Record<string, string> = {}) {
    await TestBed.configureTestingModule({
      imports: [CatalogPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(queryParams)) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CatalogPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  }

  it('should create', async () => {
    await create();
    expect(component).toBeTruthy();
  });

  it('opening /catalogo?para=M from a home tile filters by Mujer', async () => {
    await create({ para: 'M' });
    expect(TestBed.inject(CatalogStore).genderFilter()).toBe('M');
  });
});
