import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthStore } from '../../../application/auth.store';
import { DeliveryOptionsRepository } from '../../../infrastructure/delivery-options.repository';
import { DeliveryMethod } from '../../../domain/delivery-info.model';
import {
  AgencyLookup,
  DepartmentOption,
  selectionOf,
} from '../../../domain/peru-location.model';
import {
  NO_COVERAGE,
  autoAgency,
  deliveryFormProblems,
} from '../../../domain/delivery-form-rules';
import { AgencyMap } from '../../components/agency-map/agency-map';

/**
 * Mi cuenta → Datos de entrega: celular, DNI, departamento, provincia y
 * distrito, dirección, referencia y el modo de envío (motorizado solo en Lima
 * Metropolitana, o una agencia Shalom elegida en lista o en el mapa).
 * El checkout usa estos datos guardados.
 */
@Component({
  selector: 'app-delivery-details-page',
  imports: [RouterLink, AgencyMap],
  templateUrl: './delivery-details-page.html',
  styleUrl: './delivery-details-page.scss',
})
export class DeliveryDetailsPage {
  readonly store = inject(AuthStore);
  private readonly options = inject(DeliveryOptionsRepository);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly noCoverage = NO_COVERAGE;

  // ── Formulario (arranca con lo guardado) ──
  private readonly saved = this.store.currentUser()?.deliveryInfo;
  private readonly start = selectionOf(this.saved?.ubigeo);
  readonly phone = signal(this.saved?.phone ?? '');
  readonly dni = signal(this.saved?.dni ?? '');
  readonly department = signal(this.start.department);
  readonly province = signal(this.start.province);
  readonly district = signal(this.start.district);
  readonly address = signal(this.saved?.address ?? '');
  readonly reference = signal(this.saved?.reference ?? '');
  readonly method = signal<DeliveryMethod | null>(this.saved?.method ?? null);
  readonly agencyId = signal<string | null>(this.saved?.agencyId ?? null);

  // ── Ubigeo ──
  readonly departments = signal<DepartmentOption[]>([]);
  readonly locationsError = signal<string | null>(null);
  readonly provinces = computed(
    () => this.departments().find((d) => d.code === this.department())?.provinces ?? [],
  );
  readonly districts = computed(
    () => this.provinces().find((p) => p.code === this.province())?.districts ?? [],
  );

  // ── Agencias y cobertura del distrito elegido ──
  readonly lookup = signal<AgencyLookup | null>(null);
  readonly lookupLoading = signal(false);
  readonly agencies = computed(() => this.lookup()?.agencies ?? []);
  readonly selectedAgency = computed(
    () => this.agencies().find((a) => a.id === this.agencyId()) ?? null,
  );
  readonly onlyExamples = computed(
    () => this.agencies().length > 0 && this.agencies().every((a) => a.example),
  );
  readonly motorizadoBlocked = computed(() => this.lookup()?.motorizadoCovers === false);

  // ── Guardar ──
  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);
  readonly triedToSave = signal(false);

  readonly problems = computed(() =>
    deliveryFormProblems(
      {
        method: this.method(),
        phone: this.phone(),
        dni: this.dni(),
        ubigeo: this.district(),
        address: this.address(),
        reference: this.reference(),
        agencyId: this.agencyId(),
      },
      this.lookup(),
    ),
  );
  readonly canSave = computed(
    () => this.problems().length === 0 && !this.saving() && !this.lookupLoading(),
  );

  constructor() {
    this.options
      .locations()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.departments.set(list),
        error: () =>
          this.locationsError.set('No pudimos cargar los distritos. Recarga la página.'),
      });

    // Al cambiar de distrito: agencias cercanas y si llega el motorizado.
    effect((onCleanup) => {
      const ubigeo = this.district();
      this.lookup.set(null);
      if (!/^\d{6}$/.test(ubigeo)) return;
      this.lookupLoading.set(true);
      const sub = this.options.agencies(ubigeo).subscribe({
        next: (found) => {
          this.lookup.set(found);
          this.lookupLoading.set(false);
          this.agencyId.set(autoAgency(found, this.agencyId()));
          // Fuera de cobertura no se deja elegido el motorizado.
          if (!found.motorizadoCovers && this.method() === 'motorizado') this.method.set('shalom');
        },
        error: () => this.lookupLoading.set(false),
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  text(field: 'phone' | 'dni' | 'address' | 'reference', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    // Celular y DNI: solo números.
    this[field].set(field === 'phone' || field === 'dni' ? value.replace(/\D+/g, '') : value);
  }

  pickDepartment(event: Event): void {
    this.department.set((event.target as HTMLSelectElement).value);
    this.province.set('');
    this.district.set('');
  }

  pickProvince(event: Event): void {
    this.province.set((event.target as HTMLSelectElement).value);
    this.district.set('');
  }

  pickDistrict(event: Event): void {
    this.district.set((event.target as HTMLSelectElement).value);
  }

  pickMethod(method: DeliveryMethod): void {
    if (method === 'motorizado' && this.motorizadoBlocked()) return;
    this.method.set(method);
  }

  pickAgency(id: string): void {
    this.agencyId.set(id);
  }

  save(event?: Event): void {
    event?.preventDefault();
    this.triedToSave.set(true);
    if (!this.canSave()) return;
    this.saving.set(true);
    this.saveError.set(null);
    this.store.saveDeliveryInfo(
      {
        method: this.method()!,
        phone: this.phone(),
        dni: this.dni(),
        ubigeo: this.district(),
        address: this.address().trim(),
        reference: this.reference().trim(),
        agencyId: this.method() === 'shalom' ? this.agencyId() : null,
      },
      (error) => {
        this.saving.set(false);
        this.saveError.set(error);
        if (!error) {
          const back = this.route.snapshot.queryParamMap.get('volver');
          // Solo rutas internas conocidas (no se sigue cualquier dirección).
          void this.router.navigateByUrl(back === 'checkout' ? '/carrito/checkout' : '/cuenta');
        }
      },
    );
  }
}
