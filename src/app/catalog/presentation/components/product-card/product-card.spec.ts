import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { ProductCard } from './product-card';
import { Product } from '../../../domain/product.model';

const PRODUCT: Product = {
  id: 'p1',
  name: 'Conjunto Tiburón',
  description: '',
  category: 'Conjuntos',
  price: 139.9,
  imageUrl: '/images/sin-foto.svg',
  published: true,
  featured: false,
  salesCount: 0,
  createdAt: '2020-01-01',
  variants: [{ sku: 'RS-CJTB-H-M-ROJ-T1', gender: 'H', size: 'M', color: 'ROJ', totalStock: 20 }],
};

describe('ProductCard', () => {
  let component: ProductCard;
  let fixture: ComponentFixture<ProductCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductCard],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductCard);
    fixture.componentRef.setInput('product', PRODUCT);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('without an active promo shows only the regular price', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.price')?.textContent).toContain('139.90');
    expect(el.querySelector('.price-regular')).toBeNull();
    expect(el.querySelector('.badge-promo')).toBeNull();
  });
});
