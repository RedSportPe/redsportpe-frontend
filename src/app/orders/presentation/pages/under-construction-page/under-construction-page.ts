import { Component } from '@angular/core';
import { UnderConstructionCard } from '../../components/under-construction-card/under-construction-card';

/** /carrito (y sus pasos) mientras las compras por la web están cerradas. */
@Component({
  selector: 'app-under-construction-page',
  imports: [UnderConstructionCard],
  template: `<section class="uc-page"><app-under-construction-card /></section>`,
  styles: `.uc-page { padding: 4rem 1.2rem; }`,
})
export class UnderConstructionPage {}
