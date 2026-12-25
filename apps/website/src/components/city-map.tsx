import type { City } from '@/lib/types';

/** The real service boundary and listed places, drawn to scale. No streets are shown, because none are known here. */
export function CityMap({ city, className }: { city: City; className?: string }) {
  const ring = city.boundary?.coordinates[0];
  if (!ring) return null;
  const squash = Math.cos((city.lat * Math.PI) / 180);
  const xs = ring.map((p) => p[0] * squash), ys = ring.map((p) => -p[1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const scale = 620 / (Math.max(...ys) - y0);
  const at = (lng: number, lat: number) => [(lng * squash - x0) * scale + 40, (-lat - y0) * scale + 30] as const;
  const width = (Math.max(...xs) - x0) * scale + 80;
  const places = city.places.filter((p) => p.in_area).map((p) => ({ ...p, xy: at(p.lng, p.lat) })).sort((a, b) => a.xy[1] - b.xy[1]);
  // Label a place only where its text stays inside the area and clear of everything else.
  const edge = ring.map((p) => at(p[0], p[1]));
  const inside = (x: number, y: number) => edge.reduce((odd, [ax, ay], i) => { const [bx, by] = edge[(i + 1) % edge.length]!; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd; }, false);
  const labels: { id: string; x: number; y: number; anchor: 'start' | 'end' | 'middle'; lines: string[] }[] = [];
  const taken: [number, number, number, number][] = places.map((p) => [p.xy[0] - 7, p.xy[1] - 7, p.xy[0] + 7, p.xy[1] + 7]);
  for (const p of places) for (const anchor of ['start', 'end', 'middle'] as const) {
    const words = p.name.split(' ');
    const lines = anchor === 'middle' && words.length > 1 ? [words.slice(0, Math.floor(words.length / 2)).join(' '), words.slice(Math.floor(words.length / 2)).join(' ')] : [p.name];
    const w = Math.max(...lines.map((l) => l.length)) * 8.4, x = p.xy[0] + { start: 13, end: -13, middle: 0 }[anchor], y = anchor === 'middle' ? p.xy[1] + 27 : p.xy[1] + 6;
    const left = x - { start: 0, end: w, middle: w / 2 }[anchor];
    const box: [number, number, number, number] = [left, y - 17, left + w, y + 6 + (lines.length - 1) * 21];
    const fits = ([[0, 1], [2, 1], [0, 3], [2, 3]] as const).every(([i, j]) => inside(box[i], box[j])) && !taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]);
    if (fits) { taken.push(box); labels.push({ id: p.id, x, y, anchor, lines }); break; }
  }
  return (
    <svg viewBox={`0 0 ${width.toFixed(0)} 680`} className={className} role="img" aria-label={`The area Navuka serves in ${city.name}, with ${places.length} well-known places. They are listed beside the map.`}>
      <path d={`M${ring.map((p) => at(p[0], p[1]).map((n) => n.toFixed(1)).join(' ')).join('L')}Z`} fill="var(--c-river)" stroke="var(--c-river)" strokeWidth="22" strokeLinejoin="round" />
      {places.map((p) => <circle key={p.id} cx={p.xy[0]} cy={p.xy[1]} r="6" fill="#ffb02e" />)}
      {labels.map((l) => <text key={l.id} x={l.x} y={l.y} textAnchor={l.anchor} fontSize="18" fontWeight="500" fill="#fff">{l.lines.map((t, i) => <tspan key={t} x={l.x} dy={i ? 21 : 0}>{t}</tspan>)}</text>)}
    </svg>
  );
}
