/**
 * Fare = base + distance + time (never below the minimum) + peak + waiting + booking fee − discount + tax
 *        + earlier cancellation fees − credit, rounded to a whole currency unit.
 * Pure and integer-only. It runs on the server; no client sends an amount.
 */
export interface PricingRule {
  id: string;
  base_minor: number; included_metres: number; per_km_minor: number; per_minute_minor: number; minimum_minor: number;
  free_waiting_seconds: number; waiting_minute_minor: number; booking_fee_minor: number;
  cancel_grace_seconds: number; cancel_bps: number; cancel_max_minor: number;
  tax_bps: number; commission_bps: number; max_surge: number;
}
export interface PromotionRule { id: string; code: string; percent_bps: number; flat_minor: number; max_discount_minor: number; min_fare_minor: number }

export interface FareInput {
  rule: PricingRule;
  distanceMetres: number;
  durationSeconds: number;
  surge: number;
  waitingSeconds?: number;
  promotion?: PromotionRule | null;
  duesMinor?: number;
  creditMinor?: number;
  commissionEnabled: boolean;
  roundTo: number;                 // minor units in one whole unit: 100 for INR, 1 for JPY
}

export interface FareBreakdown {
  base_minor: number; distance_minor: number; time_minor: number; minimum_adjustment_minor: number;
  surge_multiplier: number; surge_minor: number; waiting_seconds: number; waiting_minor: number; booking_fee_minor: number;
  subtotal_minor: number; discount_minor: number; promotion_code: string | null; tax_bps: number; tax_minor: number;
  dues_minor: number; credit_minor: number; rounding_minor: number; total_minor: number;
  driver_gross_minor: number; commission_minor: number;
}

const bps = (amount: number, rate: number) => Math.round((amount * rate) / 10_000);

export function calculateFare(i: FareInput): FareBreakdown {
  const { rule } = i;
  if (!(i.distanceMetres >= 0) || !(i.durationSeconds >= 0)) throw new RangeError('distance and duration must not be negative');

  const distance = Math.round((Math.max(0, i.distanceMetres - rule.included_metres) * rule.per_km_minor) / 1000);
  const time = Math.round((i.durationSeconds * rule.per_minute_minor) / 60);
  const metered = rule.base_minor + distance + time;
  const minimumAdjustment = Math.max(0, rule.minimum_minor - metered);

  const surge = Math.min(Math.max(1, i.surge), rule.max_surge);
  const surgeMinor = Math.round((metered + minimumAdjustment) * (surge - 1));

  const waitingSeconds = Math.max(0, i.waitingSeconds ?? 0);
  const billableMinutes = Math.ceil(Math.max(0, waitingSeconds - rule.free_waiting_seconds) / 60);
  const waiting = billableMinutes * rule.waiting_minute_minor;

  const driverGross = metered + minimumAdjustment + surgeMinor + waiting;
  const subtotal = driverGross + rule.booking_fee_minor;

  const p = i.promotion;
  const discount = p && subtotal >= p.min_fare_minor
    ? Math.min(subtotal, p.max_discount_minor, p.flat_minor || bps(subtotal, p.percent_bps)) : 0;

  const tax = bps(subtotal - discount, rule.tax_bps);
  const dues = i.duesMinor ?? 0;
  const beforeCredit = subtotal - discount + tax + dues;
  const rounded = Math.round(beforeCredit / i.roundTo) * i.roundTo;
  const credit = Math.min(i.creditMinor ?? 0, rounded);

  return {
    base_minor: rule.base_minor, distance_minor: distance, time_minor: time, minimum_adjustment_minor: minimumAdjustment,
    surge_multiplier: surge, surge_minor: surgeMinor, waiting_seconds: waitingSeconds, waiting_minor: waiting,
    booking_fee_minor: rule.booking_fee_minor, subtotal_minor: subtotal,
    discount_minor: discount, promotion_code: discount > 0 ? p!.code : null,
    tax_bps: rule.tax_bps, tax_minor: tax, dues_minor: dues, credit_minor: credit,
    rounding_minor: rounded - beforeCredit, total_minor: rounded - credit,
    driver_gross_minor: driverGross, commission_minor: i.commissionEnabled ? bps(driverGross, rule.commission_bps) : 0,
  };
}

/** What a passenger pays to cancel. Zero until a driver has been committed for longer than the grace period. */
export function cancellationFee(rule: PricingRule, fareSubtotalMinor: number, secondsSinceAssigned: number | null, roundTo: number): number {
  if (secondsSinceAssigned === null || secondsSinceAssigned <= rule.cancel_grace_seconds) return 0;
  const fee = Math.min(bps(fareSubtotalMinor, rule.cancel_bps), rule.cancel_max_minor);
  return Math.floor(fee / roundTo) * roundTo;
}
