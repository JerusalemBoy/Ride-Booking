import { one, type Db } from '@navuka/config';

/** Reference data every environment needs: countries, cities, categories, documents, prices and roles. Safe to run again. */
const CATEGORIES: [string, string, string, number, number, boolean][] = [
  ['bike', 'Bike', 'ride', 1, 24, false], ['auto', 'Auto', 'ride', 3, 20, false], ['economy', 'Car', 'ride', 4, 22, false],
  ['premium', 'Premium car', 'ride', 4, 22, false], ['electric', 'Electric car', 'ride', 4, 22, true],
  ['parcel', 'Parcel', 'parcel', 0, 24, false], ['intercity', 'Intercity car', 'intercity', 4, 45, false],
];
// base, included metres, per km, per minute, minimum, waiting per minute (paise). Sample figures, not a government fare notification.
const PRICES: Record<string, [number, number, number, number, number, number]> = {
  bike: [2000, 2000, 800, 50, 3000, 100], auto: [3600, 2000, 1800, 75, 3600, 150], economy: [6000, 3000, 1600, 150, 9000, 200],
  premium: [10000, 3000, 2400, 200, 15000, 300], electric: [6500, 3000, 1550, 150, 9000, 200], parcel: [3000, 2000, 900, 50, 4000, 100], intercity: [30000, 10000, 1500, 0, 100000, 200],
};
const PERMISSIONS: [string, string][] = [
  ['analytics.read', 'See the overview'], ['rides.read', 'See rides and the live map'], ['rides.manage', 'Cancel rides'], ['drivers.read', 'See drivers'], ['drivers.verify', 'Open documents and approve, reject or suspend drivers'],
  ['users.read', 'See passengers'], ['users.manage', 'Suspend passengers'], ['pii.read', 'See full phone numbers and emails'], ['pricing.read', 'See prices'], ['pricing.manage', 'Change prices and open or close vehicle types'],
  ['marketing.manage', 'Manage promotional codes'], ['support.manage', 'Answer requests and disputes'], ['incidents.manage', 'Handle safety incidents'], ['finance.read', 'See revenue and payouts'], ['refunds.manage', 'Issue refunds'], ['payouts.manage', 'Pay or reject withdrawals'], ['audit.read', 'Read the audit log'],
];
const ROLES: [string, string, string[]][] = [
  ['super_admin', 'Super administrator', PERMISSIONS.map((p) => p[0])],
  ['operations', 'Operations manager', ['analytics.read', 'rides.read', 'rides.manage', 'drivers.read', 'drivers.verify', 'users.read', 'users.manage', 'pii.read', 'pricing.read', 'pricing.manage', 'marketing.manage', 'support.manage', 'incidents.manage']],
  ['finance', 'Finance manager', ['analytics.read', 'rides.read', 'finance.read', 'refunds.manage', 'payouts.manage', 'support.manage', 'pricing.read']],
  ['support', 'Customer support', ['rides.read', 'users.read', 'drivers.read', 'support.manage', 'incidents.manage']],
  ['verifier', 'Driver verification', ['drivers.read', 'drivers.verify']],
];

export async function seedReference(db: Db): Promise<string> {
  await db.query(`INSERT INTO countries (code, name, currency, currency_exponent, phone_prefix, phone_pattern, default_locale, locales, payment_gateways, emergency_number, max_surge, max_commission_bps, is_active) VALUES
    ('IN','India','INR',2,'+91','^\\+91[6-9][0-9]{9}$','en','{en,hi}','{razorpay}','112',2.00,2000,true),
    ('FR','France','EUR',2,'+33','^\\+33[1-9][0-9]{8}$','fr','{fr,en}','{stripe}','112',2.00,2500,false),
    ('DE','Germany','EUR',2,'+49','^\\+49[1-9][0-9]{6,11}$','de','{de,en}','{stripe}','112',2.00,2500,false) ON CONFLICT DO NOTHING`);
  await db.query(`INSERT INTO cities (country_code, slug, name, timezone, center, is_active) VALUES ('IN','bengaluru','Bengaluru','Asia/Kolkata',ST_MakePoint(77.5946,12.9716)::geography,true) ON CONFLICT DO NOTHING`);
  const city = (await one(db, "SELECT id FROM cities WHERE slug = 'bengaluru'"))!.id as string;
  await db.query(`INSERT INTO service_areas (city_id, name, boundary) SELECT $1,'Bengaluru urban',
    ST_GeogFromText('POLYGON((77.45 12.95,77.48 12.85,77.56 12.80,77.68 12.80,77.77 12.86,77.79 12.97,77.76 13.06,77.73 13.22,77.64 13.22,77.56 13.13,77.49 13.06,77.45 12.95))')
    WHERE NOT EXISTS (SELECT 1 FROM service_areas WHERE city_id = $1)`, [city]);

  for (const [i, c] of CATEGORIES.entries()) await db.query('INSERT INTO vehicle_categories (code, name, service, seats, avg_kmph, is_electric, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING', [...c, i]);
  for (const [code] of CATEGORIES) {
    const note = code === 'bike' ? 'SAMPLE SETTING, not legal clearance. Bike taxis need transport registration and a contract carriage permit, plus any conditions the state sets. Confirm before launch.' : 'SAMPLE SETTING, not legal clearance. Confirm the aggregator licence and permits before launch.';
    await db.query('INSERT INTO city_categories (city_id, category_code, is_enabled, legal_note) VALUES ($1,$2,true,$3) ON CONFLICT DO NOTHING', [city, code, note]);
    const [base, included, km, minute, minimum, waiting] = PRICES[code]!;
    await db.query(`INSERT INTO pricing_rules (city_id, category_code, base_minor, included_metres, per_km_minor, per_minute_minor, minimum_minor, waiting_minute_minor, tax_bps, commission_bps, max_surge)
      SELECT $1,$2,$3,$4,$5,$6,$7,$8,500,$9,1.5 WHERE NOT EXISTS (SELECT 1 FROM pricing_rules WHERE city_id = $1 AND category_code = $2 AND is_current)`, [city, code, base, included, km, minute, minimum, waiting, code === 'bike' ? 1000 : 1500]);
  }
  await db.query(`INSERT INTO peak_windows (city_id, label, days_of_week, starts_at, ends_at, multiplier) SELECT $1, v.label, '{1,2,3,4,5}'::smallint[], v.s::time, v.e::time, 1.2
    FROM (VALUES ('Morning peak','08:30','10:30'),('Evening peak','17:30','20:30')) v(label,s,e) WHERE NOT EXISTS (SELECT 1 FROM peak_windows WHERE city_id = $1)`, [city]);
  await db.query("INSERT INTO revenue_models (model, country_code, is_enabled) VALUES ('commission','IN',true),('driver_daily','IN',false),('driver_weekly','IN',false),('driver_monthly','IN',false),('corporate','IN',false),('parcel','IN',true),('premium_booking','IN',false),('partnership','IN',false) ON CONFLICT DO NOTHING");
  await db.query(`INSERT INTO document_types (country_code, code, name, is_mandatory, requires_expiry) VALUES
    ('IN','profile_photo','Profile photo',true,false),('IN','driving_licence','Driving licence',true,true),('IN','identity','Government identity document',true,false),
    ('IN','registration_certificate','Vehicle registration certificate',true,true),('IN','insurance','Vehicle insurance',true,true),('IN','permit','Commercial permit',true,true),('IN','vehicle_photo','Vehicle photo',true,false) ON CONFLICT DO NOTHING`);

  for (const p of PERMISSIONS) await db.query('INSERT INTO permissions VALUES ($1,$2) ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description', p);
  for (const [code, name, permissions] of ROLES) {
    await db.query('INSERT INTO roles VALUES ($1,$2) ON CONFLICT DO NOTHING', [code, name]);
    for (const p of permissions) await db.query('INSERT INTO role_permissions VALUES ($1,$2) ON CONFLICT DO NOTHING', [code, p]);
  }
  return city;
}
