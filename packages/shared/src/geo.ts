export interface LatLng { lat: number; lng: number }
export type Path = [number, number][];

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceMetres(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bearing(a: LatLng, b: LatLng): number {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function pathLength(path: Path): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const [p, q] = [path[i - 1]!, path[i]!];
    total += distanceMetres({ lat: p[0], lng: p[1] }, { lat: q[0], lng: q[1] });
  }
  return total;
}

/** The point a given distance along a path, clamped to its ends. */
export function pointAlong(path: Path, metres: number): { point: LatLng; heading: number } {
  let left = Math.max(0, metres);
  let heading = 0;
  for (let i = 1; i < path.length; i++) {
    const a = { lat: path[i - 1]![0], lng: path[i - 1]![1] };
    const b = { lat: path[i]![0], lng: path[i]![1] };
    const len = distanceMetres(a, b);
    if (len === 0) continue;
    heading = bearing(a, b);
    if (left <= len) {
      const t = left / len;
      return { point: { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t }, heading };
    }
    left -= len;
  }
  const last = path[path.length - 1]!;
  return { point: { lat: last[0], lng: last[1] }, heading };
}

/** Roads are longer than the straight line. Used for quick pickup ETAs and by the demo map provider. */
export const ROAD_FACTOR = 1.35;
export const roughEtaSeconds = (straightMetres: number, kmph: number): number =>
  Math.max(60, Math.round(((straightMetres * ROAD_FACTOR) / 1000 / kmph) * 3600));
