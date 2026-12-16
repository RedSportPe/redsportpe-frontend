import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { TeamRepository } from '../infrastructure/team.repository';
import { TeamMember } from '../domain/team-member.model';

/** Admin accounts for /admin/equipo. Loads on demand; creating one appends it. */
@Injectable({ providedIn: 'root' })
export class TeamStore {
  private repo = inject(TeamRepository);

  private _admins = signal<TeamMember[]>([]);
  private _loading = signal(false);
  private _error = signal<string | null>(null);

  readonly admins = this._admins.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  load(): void {
    this._loading.set(true);
    this._error.set(null);
    this.repo.getAdmins().subscribe({
      next: (admins) => {
        this._admins.set(admins);
        this._loading.set(false);
      },
      error: (err: Error) => {
        this._error.set(err.message);
        this._loading.set(false);
      },
    });
  }

  createAdmin(data: { name: string; email: string; password: string }): Observable<TeamMember> {
    return this.repo
      .createAdmin(data)
      .pipe(tap((member) => this._admins.update((list) => [...list, member])));
  }

  /** Next sign-in she scans a new QR (admins can't skip it) */
  resetTwoFactor(id: string): Observable<void> {
    return this.repo
      .resetTwoFactor(id)
      .pipe(
        tap(() =>
          this._admins.update((list) =>
            list.map((m) => (m.id === id ? { ...m, twoFactor: false } : m)),
          ),
        ),
      );
  }
}
