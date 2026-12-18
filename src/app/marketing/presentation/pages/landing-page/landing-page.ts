import { Component, inject, OnInit } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  LANDING_WHATSAPP_TEXT,
  mapsPointLink,
  STORE_CONTACT,
  STORE_STAND,
  whatsappLink,
} from '../../../domain/store-contact';

/** Quick links to the catalog, by who the clothes are for (?para=, read by CatalogPage) */
const CATEGORY_LINKS = [
  { label: 'Hombre', para: 'H' },
  { label: 'Mujer', para: 'M' },
  { label: 'Niño', para: 'NO' },
  { label: 'Niña', para: 'NA' },
] as const;

/**
 * Landing page at /lp (link in bio for TikTok, Facebook and WhatsApp).
 * Full screen, without the store's header: logo, buttons to the catalog,
 * social links and the stand in Fronteras Unidas de Grau with its map.
 * /landing-page redirects here (app.routes.ts).
 */
@Component({
  selector: 'app-landing-page',
  imports: [RouterLink],
  templateUrl: './landing-page.html',
  styleUrl: './landing-page.scss',
})
export class LandingPage implements OnInit {
  private title = inject(Title);
  private meta = inject(Meta);

  readonly contact = STORE_CONTACT;
  readonly stand = STORE_STAND;
  readonly categories = CATEGORY_LINKS;
  readonly chips = ['Conjuntos', 'Buzos de viaje', 'Para el frío', 'Entrenamiento', 'Cortavientos', 'Developers 👨‍💻', 'Motociclistas 🏍️'];
  readonly year = new Date().getFullYear();

  readonly whatsappUrl = whatsappLink(STORE_CONTACT.whatsappNumber, LANDING_WHATSAPP_TEXT);
  readonly gpsUrl = mapsPointLink(STORE_STAND.latitude, STORE_STAND.longitude);
  readonly directionsUrl =
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(`Fronteras Unidas de Grau, ${STORE_STAND.addressLines[0].split(' / ')[0]}, Lima`);

  ngOnInit(): void {
    this.title.setTitle('RedSport · Ropa deportiva en Lima');
    this.meta.updateTag({
      name: 'description',
      content:
        'RedSport: ropa deportiva en Lima. Conjuntos, buzos de viaje, para el frío y entrenamiento, cortavientos. ' +
        'Visítanos en Fronteras Unidas de Grau o escríbenos por WhatsApp.',
    });
  }
}
