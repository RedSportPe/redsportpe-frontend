import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { PromotionsStore } from '../../../../promotions/application/promotions.store';
import { CatalogStore } from '../../../application/catalog.store';
import { ProductCard } from '../../components/product-card/product-card';
import { SortOption, SORT_LABELS } from '../../../domain/product-sorting';
import { GenderFilter, GENDER_LABELS, colorLabel, sizeLabel, genderFromQuery } from '../../../domain/product-filtering';

@Component({
  selector: 'app-catalog-page',
  imports: [ProductCard],
  templateUrl: './catalog-page.html',
  styleUrl: './catalog-page.scss',
})
export class CatalogPage implements OnInit {
  private searchDebounce?: ReturnType<typeof setTimeout>;

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    // Debounce: waits 300ms after the user stops typing
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => this.store.changeSearch(value), 300);
  }

  readonly store = inject(CatalogStore);
  private promotionsStore = inject(PromotionsStore);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  readonly sortOptions = Object.entries(SORT_LABELS) as [SortOption, string][];
  readonly genderOptions = Object.entries(GENDER_LABELS) as [GenderFilter, string][];
  readonly colorLabel = colorLabel;
  readonly sizeLabel = sizeLabel;

  /** Placeholder cards for the skeleton loader */
  readonly skeletonItems = Array.from({ length: 6 });

  ngOnInit(): void {
    this.store.loadCatalog();
    // Product cards show the promo price, so active promos are read too
    this.promotionsStore.loadPromos();

    // Home category tiles open /catalogo?para=H|M|NO|NA
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        const gender = genderFromQuery(params.get('para'));
        if (gender) this.store.changeGender(gender);
      });
  }

  onSortChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as SortOption;
    this.store.changeSort(value);
  }

  onCategoryChange(event: Event): void {
    this.store.changeCategory((event.target as HTMLSelectElement).value);
  }

  onGenderChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as GenderFilter;
    this.store.changeGender(value);
  }

  onColorChange(event: Event): void {
    this.store.changeColor((event.target as HTMLSelectElement).value);
  }

  onSizeChange(event: Event): void {
    this.store.changeSize((event.target as HTMLSelectElement).value);
  }
}
