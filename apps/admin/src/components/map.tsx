'use client';
import { useEffect, useRef } from 'react';
import type * as Leaflet from 'leaflet';

export interface Dot { lat: number; lng: number; label: string; size: number; color: string; opacity?: number }
interface Area { name: string; boundary: GeoJSON.Polygon }

/** A map of labelled circles over the service area. It fits the area once and then leaves the view to the reader. */
export function DotMap({ dots, areas = [], height = 'h-[28rem]', label }: { dots: Dot[]; areas?: Area[]; height?: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const state = useRef<{ L: typeof Leaflet; map: Leaflet.Map; layer: Leaflet.LayerGroup; fitted: boolean } | null>(null);
  const draw = useRef<() => void>(() => undefined);
  draw.current = () => {
    const s = state.current;
    if (!s) return;
    s.layer.clearLayers();
    for (const a of areas) s.L.geoJSON(a.boundary, { interactive: false, style: { color: '#007b9e', weight: 1.5, fillOpacity: 0.04 } }).addTo(s.layer);
    for (const d of dots) s.L.circleMarker([d.lat, d.lng], { radius: d.size, color: '#fff', weight: 1.5, fillColor: d.color, fillOpacity: d.opacity ?? 0.95 }).bindTooltip(document.createTextNode(d.label) as unknown as HTMLElement).addTo(s.layer);
    if (!s.fitted && (areas.length || dots.length)) {
      s.fitted = true;
      const bounds = s.L.latLngBounds(areas.length ? areas.flatMap((a) => a.boundary.coordinates[0]!.map(([x, y]) => [y!, x!] as [number, number])) : dots.map((d) => [d.lat, d.lng] as [number, number]));
      s.map.fitBounds(bounds, { padding: [16, 16], maxZoom: 13 });
    }
  };
  useEffect(() => {
    let gone = false;
    void import('leaflet').then((L) => {
      if (gone || !box.current) return;
      const map = L.map(box.current, { scrollWheelZoom: false }).setView([12.9716, 77.5946], 11);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
      state.current = { L, map, layer: L.layerGroup().addTo(map), fitted: false };
      draw.current();
    });
    return () => { gone = true; state.current?.map.remove(); state.current = null; };
  }, []);
  useEffect(() => draw.current(), [dots, areas]);
  return <div ref={box} role="region" aria-label={label} className={`${height} w-full rounded-lg`} />;
}
