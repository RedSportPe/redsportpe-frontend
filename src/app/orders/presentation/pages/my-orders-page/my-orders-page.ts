import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CurrencyPipe, DatePipe, NgTemplateOutlet } from '@angular/common';
import { OrdersStore } from '../../../application/orders.store';
import { AuthStore } from '../../../../identity/application/auth.store';
import { Order, DELIVERY_METHOD_LABELS } from '../../../domain/order.model';
import {
  TRACKING_STEPS,
  dispatchStatus,
  isDelivered,
  splitByProgress,
} from '../../../domain/order-tracking';
import { colorLabel } from '../../../../catalog/domain/product-filtering';
import { IncidentsStore } from '../../../application/incidents.store';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_STATUS_LABELS,
  Incident,
  IncidentCategory,
  incidentCategoryLabel,
} from '../../../domain/incident.model';
import { ORDER_STAGE_LABELS, orderStage } from '../../../domain/order-stage';

@Component({
  selector: 'app-my-orders-page',
  imports: [RouterLink, CurrencyPipe, DatePipe, NgTemplateOutlet],
  templateUrl: './my-orders-page.html',
  styleUrl: './my-orders-page.scss',
})
export class MyOrdersPage {
  readonly ordersStore = inject(OrdersStore);
  readonly authStore = inject(AuthStore);
  readonly incidentsStore = inject(IncidentsStore);

  readonly categories = INCIDENT_CATEGORIES;
  readonly incidentStatusLabels = INCIDENT_STATUS_LABELS;
  readonly categoryLabel = incidentCategoryLabel;
  readonly stageLabels = ORDER_STAGE_LABELS;
  readonly orderStage = orderStage;

  readonly methodLabels = DELIVERY_METHOD_LABELS;
  readonly isDelivered = isDelivered;
  readonly colorLabel = colorLabel;
  readonly dispatchStatus = dispatchStatus;

  /** /pedidos = en curso; /pedidos/historial = ya entregados */
  readonly history = inject(ActivatedRoute).snapshot.data['history'] === true;
  private readonly split = computed(() => splitByProgress(this.ordersStore.paidOrders()));
  readonly orders = computed(() =>
    this.history ? this.split().history : this.split().inProgress,
  );
  /** Pago informado y esperando a la administradora (solo en "En curso") */
  readonly awaiting = computed(() => (this.history ? [] : this.ordersStore.awaitingConfirmation()));
  readonly otherCount = computed(() =>
    this.history ? this.split().inProgress.length : this.split().history.length,
  );

  constructor() {
    // Payments the store confirmed since the last visit show up here
    this.ordersStore.reload();
    this.incidentsStore.load();
  }

  // ---- Reportar incidente ----
  /** Pedido con el formulario de reporte abierto */
  readonly reporting = signal<string | null>(null);
  readonly category = signal<IncidentCategory>('entrega');
  readonly message = signal('');
  readonly sending = signal(false);
  readonly reportError = signal<string | null>(null);
  readonly reportSent = signal<string | null>(null);
  /** Respuesta que escribe el cliente cuando le piden datos */
  readonly replyText = signal<Record<string, string>>({});
  readonly replyError = signal<{ id: string; message: string } | null>(null);

  openReport(orderId: string): void {
    this.reporting.set(this.reporting() === orderId ? null : orderId);
    this.category.set('entrega');
    this.message.set('');
    this.reportError.set(null);
    this.reportSent.set(null);
  }

  onCategory(event: Event): void {
    this.category.set((event.target as HTMLSelectElement).value as IncidentCategory);
  }

  onMessage(event: Event): void {
    this.message.set((event.target as HTMLTextAreaElement).value);
  }

  sendReport(orderId: string): void {
    if (this.sending()) return;
    this.sending.set(true);
    this.reportError.set(null);
    this.incidentsStore.report(orderId, this.category(), this.message(), error => {
      this.sending.set(false);
      if (error) {
        this.reportError.set(error);
        return;
      }
      this.reporting.set(null);
      this.reportSent.set(orderId);
    });
  }

  onReply(incidentId: string, event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.replyText.update(all => ({ ...all, [incidentId]: value }));
  }

  sendReply(incident: Incident): void {
    this.replyError.set(null);
    this.incidentsStore.reply(incident, this.replyText()[incident.id] ?? '', error => {
      if (error) this.replyError.set({ id: incident.id, message: error });
    });
  }

  /** Orders with their detail panel expanded */
  private _expanded = signal<Set<string>>(new Set());

  isExpanded(orderId: string): boolean {
    return this._expanded().has(orderId);
  }

  toggleDetail(orderId: string): void {
    const expanded = new Set(this._expanded());
    expanded.has(orderId) ? expanded.delete(orderId) : expanded.add(orderId);
    this._expanded.set(expanded);
  }

  steps(order: Order): string[] {
    return TRACKING_STEPS[order.method];
  }

  itemsCount(order: Order): number {
    return order.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  /** "Consultar" the first time this session; "Actualizar pedido" afterwards */
  buttonLabel(order: Order): string {
    return this.ordersStore.hasConsulted(order.id) ? 'Actualizar pedido' : 'Consultar';
  }
}
