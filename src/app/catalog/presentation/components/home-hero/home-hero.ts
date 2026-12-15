import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Top of the home page: campaign title, buttons, image blocks and the moving red band. */
@Component({
  selector: 'app-home-hero',
  imports: [RouterLink],
  templateUrl: './home-hero.html',
  styleUrl: './home-hero.scss',
})
export class HomeHero {
  /** Words of the moving red band under the hero */
  readonly tickerWords = [
    'Viste tu esfuerzo',
    'Nueva temporada',
    'Envío por motorizado',
    'Recojo en Shalom',
    'Paga con Yape o Plin',
    'Entrena sin límites',
  ];
}
