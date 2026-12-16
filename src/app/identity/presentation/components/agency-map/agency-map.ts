import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import type * as Leaflet from 'leaflet';
import { ShalomAgency } from '../../../domain/peru-location.model';

/**
 * Mapa de agencias Shalom (Leaflet + OpenStreetMap, sin clave ni costo).
 * Cada agencia es un pin; la elegida se ve en rojo. Tocar un pin la elige.
 * Leaflet se carga solo cuando el mapa aparece.
 */
@Component({
  selector: 'app-agency-map',
  template: `<div #map class="agency-map" role="region" aria-label="Mapa de agencias Shalom"></div>`,
  styles: `
    .agency-map {
      width: 100%;
      height: 280px;
      border-radius: 8px;
      border: 1px solid var(--rs-border);
      z-index: 0;
    }
  `,
})
export class AgencyMap implements AfterViewInit, OnDestroy {
  readonly agencies = input.required<ShalomAgency[]>();
  readonly selectedId = input<string | null>(null);
  readonly selected = output<string>();

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('map');
  private L?: typeof Leaflet;
  private map?: Leaflet.Map;
  private layer?: Leaflet.LayerGroup;

  constructor() {
    effect(() => this.draw(this.agencies(), this.selectedId()));
  }

  async ngAfterViewInit(): Promise<void> {
    // Leaflet es CommonJS: según el empaquetador llega como módulo o en default.
    const mod = (await import('leaflet')) as typeof Leaflet & { default?: typeof Leaflet };
    const L = mod.default ?? mod;
    this.L = L;
    this.map = L.map(this.host().nativeElement, { scrollWheelZoom: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; colaboradores de OpenStreetMap',
    }).addTo(this.map);
    this.layer = L.layerGroup().addTo(this.map);
    this.draw(this.agencies(), this.selectedId());
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  private draw(agencies: ShalomAgency[], selectedId: string | null): void {
    const L = this.L;
    if (!L || !this.map || !this.layer) return;
    this.layer.clearLayers();
    const points: Leaflet.LatLngTuple[] = [];
    for (const agency of agencies) {
      const point: Leaflet.LatLngTuple = [agency.latitude, agency.longitude];
      points.push(point);
      const chosen = agency.id === selectedId;
      L.circleMarker(point, {
        radius: chosen ? 11 : 8,
        color: chosen ? '#b00020' : '#333',
        weight: 2,
        fillColor: chosen ? '#e10600' : '#ffffff',
        fillOpacity: 1,
      })
        .bindTooltip(agency.name)
        .on('click', () => this.selected.emit(agency.id))
        .addTo(this.layer);
    }
    if (points.length === 1) this.map.setView(points[0], 15);
    else if (points.length > 1) this.map.fitBounds(L.latLngBounds(points), { padding: [30, 30] });
    else this.map.setView([-9.19, -75.02], 5); // Perú
    // Si el contenedor cambió de tamaño (aparece al elegir Shalom), Leaflet recalcula.
    setTimeout(() => this.map?.invalidateSize());
  }
}
