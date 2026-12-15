import { Component, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogStore } from '../../../application/catalog.store';
import { PromotionsStore } from '../../../../promotions/application/promotions.store';
import { TrendsCarousel } from '../../components/trends-carousel/trends-carousel';
import { ProductCard } from '../../components/product-card/product-card';
import { STORE_LINKS } from '../../../../core/store-links';
import { RevealDirective } from '../../../../layout/reveal/reveal.directive';
import { HomeHero } from '../../components/home-hero/home-hero';

/** Shortcut tiles under the hero: each opens the catalog filtered by "Para". */
interface CategoryTile {
  label: string;
  gender: 'H' | 'M' | 'NO' | 'NA';
  caption: string;
}

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, TrendsCarousel, ProductCard, RevealDirective, HomeHero],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage implements OnInit {
  readonly store = inject(CatalogStore);
  private promotionsStore = inject(PromotionsStore);

  /** Empty until the real WhatsApp Community invite link is set in core/store-links.ts */
  readonly whatsappCommunityUrl = STORE_LINKS.whatsappCommunity;

  readonly categories: CategoryTile[] = [
    { label: 'Hombre', gender: 'H', caption: 'Polos, shorts y conjuntos' },
    { label: 'Mujer', gender: 'M', caption: 'Leggings, tops y conjuntos' },
    { label: 'Niño', gender: 'NO', caption: 'Tallas 4 a 16' },
    { label: 'Niña', gender: 'NA', caption: 'Tallas 4 a 16' },
  ];

  /** Grey blocks shown while the catalog has no products yet */
  readonly comingSoonSlots = Array.from({ length: 4 });

  ngOnInit(): void {
    this.store.loadCatalog();
    // Product cards show the promo price, so active promos are read too
    this.promotionsStore.loadPromos();
  }
}
