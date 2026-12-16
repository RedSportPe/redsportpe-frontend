import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../../application/auth.store';
import { isStaff } from '../../../domain/user.model';
import { DeleteAccountDialog } from '../../components/delete-account-dialog/delete-account-dialog';

/**
 * Mi cuenta → "Otros" (/cuenta/otros): less common account options.
 * For now only "Borrar cuenta"; more options will be added here.
 * Customers only: admins and cashiers are managed by the admin.
 */
@Component({
  selector: 'app-account-options-page',
  imports: [RouterLink, DeleteAccountDialog],
  templateUrl: './account-options-page.html',
  styleUrl: './account-options-page.scss',
})
export class AccountOptionsPage {
  readonly store = inject(AuthStore);

  readonly staff = computed(() => {
    const user = this.store.currentUser();
    return user ? isStaff(user.role) : false;
  });

  readonly deleting = signal(false);
}
