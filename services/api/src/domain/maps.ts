import { distanceMetres, ROAD_FACTOR, type LatLng, type Path } from '@navuka/shared';
import { env, pool, rows } from '@navuka/config';
import { ApiError } from '../lib/errors.ts';

export interface RouteResult { path: Path; distanceMetres: number; provider: string }
export interface PlaceResult { name: string; address: string; lat: number; lng: number }

/** The only place that talks to a map service. A Google Maps provider implements the same four methods. */
export interface MapProvider {
  readonly name: string;
  readonly simulated: boolean;
  route(stops: LatLng[]): Promise<RouteResult>;
  search(cityId: string, text: string): Promise<PlaceResult[]>;
  reverse(p: LatLng): Promise<PlaceResult>;
}

/** Works offline: a stepped path between the stops, and a small table of real places. Not real roads. */
export const demoMaps: MapProvider = {
  name: 'demo',
  simulated: true,
  async route(stops) {
    const path: Path = [[stops[0]!.lat, stops[0]!.lng]];
    let metres = 0;
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1]!, stops[i]!];
      metres += distanceMetres(a, b) * ROAD_FACTOR;
      const steps = Math.max(2, Math.min(8, Math.round(distanceMetres(a, b) / 900)));
      let { lat, lng } = a;
      for (let s = 1; s <= steps; s++) {   // alternate east-west and north-south, like city blocks
        const next = { lat: a.lat + ((b.lat - a.lat) * s) / steps, lng: a.lng + ((b.lng - a.lng) * s) / steps };
        path.push(s % 2 ? [lat, next.lng] : [next.lat, lng], [next.lat, next.lng]);
        ({ lat, lng } = next);
      }
    }
    return { path, distanceMetres: Math.max(1, Math.round(metres)), provider: 'demo' };
  },
  async search(cityId, text) {
    const like = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
    return rows<PlaceResult>(pool, `
      SELECT name, address, ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng FROM places
      WHERE city_id = $1 AND (name ILIKE $2 OR address ILIKE $2) ORDER BY (name ILIKE $2) DESC, name LIMIT 8`, [cityId, like]);
  },
  async reverse(p) {
    const [near] = await rows<PlaceResult & { metres: number }>(pool, `
      SELECT name, address, ST_Distance(location, ST_MakePoint($2, $1)::geography) AS metres FROM places
      ORDER BY location <-> ST_MakePoint($2, $1)::geography LIMIT 1`, [p.lat, p.lng]);
    if (!near) return { name: 'Pinned location', address: 'Pinned location', ...p };
    const name = near.metres < 150 ? near.name : `Near ${near.name}`;
    return { name, address: near.address, ...p };
  },
};

export function maps(): MapProvider {
  if (env.DEMO_MODE || env.NODE_ENV === 'test') return demoMaps;
  throw new ApiError(503, 'MAPS_NOT_CONFIGURED', 'No map provider is set up for this environment.');
}
