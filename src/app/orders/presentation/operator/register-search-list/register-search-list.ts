import { Component, input, output } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { colorLabel, sizeLabel } from '../../../../catalog/domain/product-filtering';
import { RegisterMatch } from '../../../domain/register-search';

/** Drop-down under the caja's search box (Caja and Consultar precio): one row
 *  per talla + color of the tienda, with photo, price and stock. The page owns
 *  the keyboard (↑ ↓ Enter Escape); this only draws the rows and reports a pick. */
@Component({
  selector: 'app-register-search-list',
  imports: [CurrencyPipe],
  templateUrl: './register-search-list.html',
  styleUrl: './register-search-list.scss',
})
export class RegisterSearchList {
  readonly matches = input.required<RegisterMatch[]>();
  /** How many matched in total (the list shows only the first rows) */
  readonly total = input.required<number>();
  readonly activeIndex = input(-1);
  /** Unit price to show per product (promo price when one is active) */
  readonly priceOf = input.required<(match: RegisterMatch) => number>();
  readonly pick = output<RegisterMatch>();

  readonly colorLabel = colorLabel;
  readonly sizeLabel = sizeLabel;

  /** Keeps the focus in the search box, so the click doesn't blur it first */
  keepFocus(event: MouseEvent): void {
    event.preventDefault();
  }
}
