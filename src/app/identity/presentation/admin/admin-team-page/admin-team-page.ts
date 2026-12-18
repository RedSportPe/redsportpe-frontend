import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TeamStore } from '../../../application/team.store';
import { AuthStore } from '../../../application/auth.store';
import {
  isValidEmail,
  isValidPassword,
  MIN_PASSWORD_LENGTH,
} from '../../../domain/credentials-rules';
import { STAFF_EMAIL_DOMAIN, TeamMember } from '../../../domain/team-member.model';
import { confirmResetTwoFactor } from '../../../../core/delete-confirmations';

/** "Equipo": the admin creates other admin accounts (e.g. admin@redsportperu.store).
 *  Store cashier logins are created with each tienda in Agentes Comerciales. */
@Component({
  selector: 'app-admin-team-page',
  imports: [DatePipe, RouterLink],
  templateUrl: './admin-team-page.html',
  styleUrl: '../admin-agents-page/admin-agents-page.scss',
})
export class AdminTeamPage implements OnInit {
  readonly store = inject(TeamStore);
  readonly auth = inject(AuthStore);

  readonly domain = STAFF_EMAIL_DOMAIN;
  readonly minLength = MIN_PASSWORD_LENGTH;

  readonly name = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  readonly created = signal<string | null>(null);

  readonly canSave = computed(
    () =>
      this.name().trim() !== '' &&
      isValidEmail(this.email()) &&
      isValidPassword(this.password()) &&
      !this.saving(),
  );

  /** A gentle hint, not a rule: any email works as a login */
  readonly outsideDomain = computed(() => {
    const email = this.email().trim().toLowerCase();
    return email.includes('@') && !email.endsWith(`@${this.domain}`);
  });

  ngOnInit(): void {
    this.store.load();
  }

  onInput(field: 'name' | 'email' | 'password', event: Event): void {
    this[field].set((event.target as HTMLInputElement).value);
    this.formError.set(null);
    this.created.set(null);
  }

  save(): void {
    if (!this.canSave()) return;
    this.saving.set(true);
    this.formError.set(null);
    this.store
      .createAdmin({ name: this.name(), email: this.email(), password: this.password() })
      .subscribe({
        next: (member) => {
          this.saving.set(false);
          this.created.set(member.email);
          this.clearForm();
        },
        error: (err: Error) => {
          this.saving.set(false);
          this.formError.set(err.message);
        },
      });
  }

  clearForm(): void {
    this.name.set('');
    this.email.set('');
    this.password.set('');
    this.formError.set(null);
  }

  // ── Two-step verification (Google Authenticator) ──
  readonly resettingId = signal<string | null>(null);
  readonly resetMessage = signal<string | null>(null);

  /** She lost her phone and backup codes: next sign-in shows a new QR */
  resetTwoFactor(member: TeamMember): void {
    if (this.resettingId() || !window.confirm(confirmResetTwoFactor(member.name))) return;
    this.resettingId.set(member.id);
    this.resetMessage.set(null);
    this.store.resetTwoFactor(member.id).subscribe({
      next: () => {
        this.resettingId.set(null);
        this.resetMessage.set(
          `Listo. ${member.name} escaneará un QR nuevo la próxima vez que entre.`,
        );
      },
      error: (err: Error) => {
        this.resettingId.set(null);
        this.resetMessage.set(err.message);
      },
    });
  }
}
