import { one, rows, type Db } from '@navuka/config';
import { conflict } from '../lib/errors.ts';
import type { PricingRule, PromotionRule } from './fare.ts';

export async function currentSurge(db: Db, cityId: string, at: Date): Promise<number> {
  const r = await one<{ m: number }>(db, `
    SELECT coalesce(max(w.multiplier), 1) AS m FROM peak_windows w JOIN cities c ON c.id = w.city_id
    WHERE w.city_id = $1 AND w.is_active
      AND extract(dow FROM $2::timestamptz AT TIME ZONE c.timezone)::int = ANY (w.days_of_week)
      AND ($2::timestamptz AT TIME ZONE c.timezone)::time >= w.starts_at
      AND ($2::timestamptz AT TIME ZONE c.timezone)::time < w.ends_at`, [cityId, at]);
  return r!.m;
}

export async function revenueModelEnabled(db: Db, model: string, cityId: string, category: string): Promise<boolean> {
  const r = await one<{ is_enabled: boolean }>(db, `
    SELECT m.is_enabled FROM revenue_models m JOIN cities c ON c.country_code = m.country_code
    WHERE m.model = $1 AND c.id = $2 AND (m.city_id IS NULL OR m.city_id = c.id) AND (m.category_code IS NULL OR m.category_code = $3)
    ORDER BY (m.city_id IS NOT NULL) DESC, (m.category_code IS NOT NULL) DESC LIMIT 1`, [model, cityId, category]);
  return r?.is_enabled ?? false;
}

export interface OpenCategory { code: string; name: string; service: string; seats: number; avg_kmph: number; is_electric: boolean; rule: PricingRule }

/** Categories that are lawful, enabled and priced in the city. */
export const openCategories = (db: Db, cityId: string): Promise<OpenCategory[]> => rows<OpenCategory>(db, `
  SELECT c.code, c.name, c.service, c.seats, c.avg_kmph, c.is_electric, to_jsonb(p) AS rule
  FROM vehicle_categories c
  JOIN city_categories cc ON cc.category_code = c.code AND cc.city_id = $1 AND cc.is_enabled
  JOIN pricing_rules p ON p.category_code = c.code AND p.city_id = $1 AND p.is_current
  ORDER BY c.sort_order`, [cityId]);

export async function usablePromotion(db: Db, code: string, passengerId: string, cityId: string): Promise<PromotionRule> {
  const p = await one<PromotionRule & Record<string, any>>(db, `
    SELECT p.*, (p.starts_at <= now() AND p.ends_at > now() AND p.is_active) AS live,
      (SELECT count(*) FROM rides r WHERE r.promotion_id = p.id AND r.passenger_id = $2 AND r.status <> 'cancelled') AS used_by_user,
      (SELECT count(*) FROM rides r WHERE r.promotion_id = p.id AND r.status <> 'cancelled') AS used_total,
      EXISTS (SELECT 1 FROM rides r WHERE r.passenger_id = $2 AND r.status <> 'cancelled') AS has_ridden
    FROM promotions p JOIN cities c ON c.id = $3
    WHERE p.code = upper($1) AND p.country_code = c.country_code AND (p.city_id IS NULL OR p.city_id = c.id)`, [code, passengerId, cityId]);
  if (!p || !p.live) throw conflict('PROMO_INVALID', 'This code is not valid here or has ended.');
  if (p.first_ride_only && p.has_ridden) throw conflict('PROMO_FIRST_RIDE_ONLY', 'This code is only for a first ride.');
  if (p.used_by_user >= p.per_user_limit) throw conflict('PROMO_USED', 'You have already used this code.');
  if (p.total_limit !== null && p.used_total >= p.total_limit) throw conflict('PROMO_EXHAUSTED', 'This code has been fully used.');
  return p;
}
