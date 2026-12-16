import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { LoyaltyRepository } from '../../../infrastructure/loyalty.repository';
import { PointsMovement, movementLabel } from '../../../domain/loyalty.model';

const FIRST_ROWS = 5;

/** Mi cuenta: where each Puntos RedSport came from (web, tienda física, anulada) */
@Component({
  selector: 'app-points-history',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './points-history.html',
  styleUrl: './points-history.scss',
})
export class PointsHistory implements OnInit {
  private repository = inject(LoyaltyRepository);

  readonly movements = signal<PointsMovement[] | null>(null);
  readonly failed = signal(false);
  readonly showAll = signal(false);
  readonly label = movementLabel;

  readonly visible = computed(() => {
    const all = this.movements() ?? [];
    return this.showAll() ? all : all.slice(0, FIRST_ROWS);
  });
  readonly hiddenCount = computed(() => Math.max(0, (this.movements()?.length ?? 0) - FIRST_ROWS));

  ngOnInit(): void {
    this.repository.mine().subscribe({
      next: book => this.movements.set(book.movements),
      error: () => this.failed.set(true),
    });
  }
}
