import { describe, expect, it } from 'vitest';
import { calculateFare, cancellationFee } from '../../services/api/src/domain/fare.ts';

const rule = {
  id: 'r', base_minor: 6000, included_metres: 3000, per_km_minor: 1600, per_minute_minor: 150, minimum_minor: 9000, free_waiting_seconds: 180, waiting_minute_minor: 200,
  booking_fee_minor: 500, cancel_grace_seconds: 120, cancel_bps: 1000, cancel_max_minor: 10000, tax_bps: 500, commission_bps: 1500, max_surge: 1.5,
};
const input = { rule, distanceMetres: 10_000, durationSeconds: 1800, surge: 1, commissionEnabled: true, roundTo: 100 };
const adds = (f: ReturnType<typeof calculateFare>) =>
  f.base_minor + f.distance_minor + f.time_minor + f.minimum_adjustment_minor + f.surge_minor + f.waiting_minor + f.booking_fee_minor - f.discount_minor + f.tax_minor + f.dues_minor + f.rounding_minor - f.credit_minor;

describe('fare calculation', () => {
  it('follows the published formula, by hand', () => {
    const f = calculateFare(input);
    // 6000 + 7 km x 1600 + 30 min x 150 = 21700, + 500 fee = 22200, + 5% tax 1110 = 23310, to the nearest rupee 23300
    expect(f).toMatchObject({ distance_minor: 11200, time_minor: 4500, subtotal_minor: 22200, tax_minor: 1110, rounding_minor: -10, total_minor: 23300, driver_gross_minor: 21700, commission_minor: 3255 });
  });
  it('raises short trips to the minimum fare', () => expect(calculateFare({ ...input, distanceMetres: 1000, durationSeconds: 60 }).minimum_adjustment_minor).toBe(9000 - 6150));
  it('caps peak pricing at the limit of the rule, and never discounts through it', () => {
    expect(calculateFare({ ...input, surge: 3 })).toMatchObject({ surge_multiplier: 1.5, surge_minor: 10850 });
    expect(calculateFare({ ...input, surge: 0.5 }).surge_minor).toBe(0);
  });
  it('charges only waiting beyond the free time, by started minute', () => {
    expect(calculateFare({ ...input, waitingSeconds: 180 }).waiting_minor).toBe(0);
    expect(calculateFare({ ...input, waitingSeconds: 181 }).waiting_minor).toBe(200);
  });
  it('limits a discount to its cap and leaves the driver share alone', () => {
    const f = calculateFare({ ...input, promotion: { id: 'p', code: 'HALF', percent_bps: 5000, flat_minor: 0, max_discount_minor: 7500, min_fare_minor: 0 } });
    expect(f).toMatchObject({ discount_minor: 7500, driver_gross_minor: 21700 });
    expect(calculateFare({ ...input, promotion: { id: 'p', code: 'BIG', percent_bps: 0, flat_minor: 3000, max_discount_minor: 3000, min_fare_minor: 99999 } }).discount_minor).toBe(0);
  });
  it('never charges less than zero when credit covers the trip', () => expect(calculateFare({ ...input, creditMinor: 999_999 })).toMatchObject({ credit_minor: 23300, total_minor: 0 }));
  it('has lines that always add up to the total', () => {
    let seed = 7;
    const r = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let i = 0; i < 2000; i++) {
      const f = calculateFare({ ...input, distanceMetres: r(60_000), durationSeconds: r(9000), surge: 1 + r(100) / 100, waitingSeconds: r(1500), duesMinor: r(3) * 1000, creditMinor: r(30_000),
        promotion: r(2) ? { id: 'p', code: 'X', percent_bps: 1 + r(9999), flat_minor: 0, max_discount_minor: 1 + r(9000), min_fare_minor: r(20_000) } : null });
      expect(adds(f)).toBe(f.total_minor);
      expect(f.total_minor).toBeGreaterThanOrEqual(0);
      expect((f.total_minor + f.credit_minor) % 100).toBe(0);
    }
  });
});

describe('cancellation fee', () => {
  it('is free before a driver commits and during the grace period', () => {
    expect(cancellationFee(rule, 22200, null, 100)).toBe(0);
    expect(cancellationFee(rule, 22200, 120, 100)).toBe(0);
  });
  it('is a share of the fare up to the cap, in whole rupees', () => {
    expect(cancellationFee(rule, 22200, 121, 100)).toBe(2200);
    expect(cancellationFee(rule, 5_000_000, 121, 100)).toBe(10000);
  });
});
