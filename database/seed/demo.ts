import { randomBytes } from 'node:crypto';
import { encrypt, hashPassword, one, rows, type Db } from '@navuka/config';
import { distanceMetres, ROAD_FACTOR } from '@navuka/shared';
import { calculateFare } from '@navuka/api';
import type { PricingRule } from '../../services/api/src/domain/fare.ts';

export const DEMO_ADMIN_PASSWORD = 'navuka-demo';

// Public landmarks with approximate positions.
export const PLACES: [string, string, number, number][] = [
  ['MG Road Metro Station', 'Mahatma Gandhi Road, Bengaluru', 12.9755, 77.6068], ['Cubbon Park', 'Kasturba Road, Bengaluru', 12.9763, 77.5929], ['Majestic Bus Station', 'Gubbi Thotadappa Road, Bengaluru', 12.9774, 77.5713],
  ['Indiranagar Metro Station', 'CMH Road, Indiranagar, Bengaluru', 12.9784, 77.6386], ['Koramangala Forum', 'Hosur Road, Koramangala, Bengaluru', 12.9346, 77.6113], ['Lalbagh Botanical Garden', 'Mavalli, Bengaluru', 12.9507, 77.5848],
  ['Whitefield Railway Station', 'Kadugodi, Whitefield, Bengaluru', 12.9957, 77.7614], ['Electronic City Phase 1', 'Hosur Road, Bengaluru', 12.8452, 77.6602], ['HSR Layout BDA Complex', 'HSR Layout, Bengaluru', 12.9116, 77.6389],
  ['Jayanagar 4th Block', 'Jayanagar, Bengaluru', 12.9291, 77.5836], ['Malleshwaram 8th Cross', 'Malleshwaram, Bengaluru', 13.0031, 77.5702], ['Hebbal Flyover', 'Bellary Road, Bengaluru', 13.0358, 77.5970],
  ['Yeshwantpur Railway Station', 'Yeshwantpur, Bengaluru', 13.0238, 77.5503], ['Marathahalli Bridge', 'Outer Ring Road, Bengaluru', 12.9569, 77.7011], ['Silk Board Junction', 'Hosur Road, Bengaluru', 12.9172, 77.6228],
  ['Kempegowda International Airport', 'Devanahalli, Bengaluru', 13.1989, 77.7068], ['Banashankari Temple', 'Kanakapura Road, Bengaluru', 12.9255, 77.5736], ['Ulsoor Lake', 'Ulsoor, Bengaluru', 12.9833, 77.6200],
  ['Bellandur', 'Outer Ring Road, Bengaluru', 12.9304, 77.6784], ['Mysuru Palace', 'Sayyaji Rao Road, Mysuru', 12.3052, 76.6552], ['Tumakuru Bus Stand', 'Tumakuru', 13.3409, 77.1010], ['Nandi Hills', 'Chikkaballapura', 13.3702, 77.6835],
];
const PASSENGERS = ['Asha Menon', 'Rohan Das', 'Meera Iyer', 'Kabir Shah', 'Nisha Pillai'];
// The first three are for people to sign in with. The rest are driven by the simulator.
const DRIVERS: { name: string; categories: string[]; make: string; model: string; colour: string; electric?: boolean }[] = [
  { name: 'Arjun Reddy', categories: ['economy', 'intercity'], make: 'Maruti Suzuki', model: 'Dzire', colour: 'White' },
  { name: 'Farah Khan', categories: ['auto'], make: 'Bajaj', model: 'RE', colour: 'Yellow' },
  { name: 'Vikram Gowda', categories: ['bike', 'parcel'], make: 'Honda', model: 'Shine', colour: 'Black' },
];
const BOT_NAMES = ['Suresh Kumar', 'Lakshmi N', 'Imran Ali', 'Deepak Rao', 'Joseph Mathew', 'Pooja Hegde', 'Manjunath B', 'Sanjay Patil', 'Ravi Shankar', 'Anita Fernandes', 'Harish Naik', 'Yusuf Pasha', 'Kiran Bhat', 'Gopal Swamy', 'Shalini Roy', 'Naveen Joshi', 'Prakash Shetty', 'Divya Nair', 'Mohan Lal', 'Tara Singh', 'Ajay Verma', 'Bhavana S', 'Chetan Kulkarni', 'Rekha Murthy'];
const BOT_VEHICLES: typeof DRIVERS = [
  { name: '', categories: ['bike', 'parcel'], make: 'TVS', model: 'Raider', colour: 'Blue' }, { name: '', categories: ['auto'], make: 'Bajaj', model: 'RE', colour: 'Green and yellow' },
  { name: '', categories: ['economy', 'intercity'], make: 'Hyundai', model: 'Aura', colour: 'Silver' }, { name: '', categories: ['electric', 'economy'], make: 'Tata', model: 'Tigor EV', colour: 'Teal', electric: true },
  { name: '', categories: ['premium', 'intercity'], make: 'Toyota', model: 'Innova Crysta', colour: 'Grey' }, { name: '', categories: ['bike', 'parcel'], make: 'Hero', model: 'Splendor', colour: 'Red' },
];

// A fixed sequence, so every demo starts from the same data.
let state = 42;
const rand = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!;

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
export const SAMPLE_DOCUMENT_KEY = 'demo-document.png';
export const SAMPLE_DOCUMENT = PNG;

export async function seedDemo(db: Db, city: string, botCount: number): Promise<void> {
  if (await one(db, "SELECT 1 AS x FROM users WHERE phone = '+919000000001'")) return;
  for (const [name, address, lat, lng] of PLACES) await db.query('INSERT INTO places (city_id, name, address, location) VALUES ($1,$2,$3,ST_MakePoint($5,$4)::geography)', [city, name, address, lat, lng]);

  const user = async (fields: { phone?: string; email?: string; name: string }) => (await one(db, "INSERT INTO users (phone, email, full_name, country_code, is_demo) VALUES ($1,$2,$3,'IN',true) RETURNING id", [fields.phone ?? null, fields.email ?? null, fields.name]))!.id as string;

  const password = await hashPassword(DEMO_ADMIN_PASSWORD);
  for (const [role, name] of [['super_admin', 'Demo Super Admin'], ['operations', 'Demo Operations'], ['finance', 'Demo Finance'], ['support', 'Demo Support'], ['verifier', 'Demo Verifier']] as const) {
    const id = await user({ email: `${role.replace('_', '')}@demo.navuka.example`, name });
    await db.query('INSERT INTO admins (user_id, role_code, password_hash, totp_secret) VALUES ($1,$2,$3,$4)', [id, role, password, encrypt(randomBytes(20).toString('hex'))]);
  }

  const passengers: string[] = [];
  for (const [i, name] of PASSENGERS.entries()) {
    const id = await user({ phone: `+91900000000${i + 1}`, name });
    await db.query('INSERT INTO passengers (user_id) VALUES ($1)', [id]);
    await db.query('INSERT INTO notification_preferences (user_id) VALUES ($1)', [id]);
    passengers.push(id);
  }
  await db.query("INSERT INTO saved_places (user_id, label, address, location) VALUES ($1,'Home','Jayanagar 4th Block, Bengaluru',ST_MakePoint(77.5836,12.9291)::geography),($1,'Work','Indiranagar Metro Station, Bengaluru',ST_MakePoint(77.6386,12.9784)::geography)", [passengers[0]]);
  await db.query("INSERT INTO emergency_contacts (user_id, full_name, phone) VALUES ($1,'Sample Contact','+919000000099')", [passengers[0]]);

  const drivers: { id: string; vehicle: string; categories: string[] }[] = [];
  const addDriver = async (phone: string, d: (typeof DRIVERS)[number], plate: string, status: 'approved' | 'pending') => {
    const id = await user({ phone, name: d.name });
    await db.query('INSERT INTO drivers (user_id, city_id, verification_status, approved_at, payout_account_ref) VALUES ($1,$2,$3::verification_status,CASE WHEN $3::text = \'approved\' THEN now() - interval \'90 days\' END,$4)', [id, city, status, `sim_acct_${phone.slice(-4)}`]);
    const vehicle = (await one(db, 'INSERT INTO vehicles (driver_id, registration_no, make, model, colour, is_electric, permit_expires_on, status) VALUES ($1,$2,$3,$4,$5,$6,current_date + 400,$7) RETURNING id', [id, plate, d.make, d.model, d.colour, d.electric ?? false, status]))!.id;
    for (const c of d.categories) await db.query('INSERT INTO vehicle_category_links VALUES ($1,$2)', [vehicle, c]);
    await db.query(`INSERT INTO driver_documents (driver_id, country_code, type_code, storage_key, mime_type, number_last4, expires_on, status, reviewed_at)
      SELECT $1,'IN',code,$2,'image/png',CASE WHEN requires_expiry THEN '0000' END,CASE WHEN requires_expiry THEN current_date + 365 END,$3::review_status,CASE WHEN $3::text = 'approved' THEN now() - interval '90 days' END FROM document_types WHERE country_code = 'IN'`, [id, SAMPLE_DOCUMENT_KEY, status]);
    if (status === 'approved') drivers.push({ id, vehicle, categories: d.categories });
  };
  for (const [i, d] of DRIVERS.entries()) await addDriver(`+91910000000${i + 1}`, d, `KA01DM000${i + 1}`, 'approved');
  await addDriver('+919100000004', { ...DRIVERS[0]!, name: 'Leela Prasad' }, 'KA01DM0004', 'pending');
  await addDriver('+919100000005', { ...DRIVERS[1]!, name: 'Omar Sheikh' }, 'KA01DM0005', 'pending');
  for (let i = 0; i < botCount; i++) await addDriver(`+9192000${String(i + 1).padStart(5, '0')}`, { ...BOT_VEHICLES[i % BOT_VEHICLES.length]!, name: BOT_NAMES[i % BOT_NAMES.length]! }, `KA05SM${String(i + 1).padStart(4, '0')}`, 'approved');

  await db.query(`INSERT INTO promotions (code, title, country_code, percent_bps, flat_minor, max_discount_minor, min_fare_minor, first_ride_only, per_user_limit, ends_at) VALUES
    ('WELCOME50','Half off your first ride, up to ₹75','IN',5000,0,7500,0,true,1,now() + interval '1 year'), ('CITY20','20% off, up to ₹40','IN',2000,0,4000,8000,false,10,now() + interval '1 year'), ('FLAT30','₹30 off fares over ₹150','IN',0,3000,3000,15000,false,5,now() + interval '1 year')`);

  // ---------- Sixty days of past rides. Asha stays new, so the first-ride offer can be tried. ----------
  const rules = new Map((await rows(db, 'SELECT * FROM pricing_rules WHERE city_id = $1 AND is_current', [city])).map((r) => [r.category_code as string, r]));
  const speed = new Map((await rows(db, 'SELECT code, avg_kmph FROM vehicle_categories')).map((r) => [r.code as string, r.avg_kmph as number]));
  const local = PLACES.filter((p) => p[2] > 12.82 && p[2] < 13.15);
  const admin = (await one(db, "SELECT user_id FROM admins WHERE role_code = 'finance'"))!.user_id;
  for (let n = 0; n < 420; n++) {
    const driver = pick(drivers);
    const category = driver.categories[0]!;
    const passenger = pick(passengers.slice(1));
    const a = pick(local);
    const b = pick(local.filter((p) => p !== a));
    const metres = Math.round(distanceMetres({ lat: a[2], lng: a[3] }, { lat: b[2], lng: b[3] }) * ROAD_FACTOR);
    const seconds = Math.round((metres / 1000 / speed.get(category)!) * 3600);
    const rule = rules.get(category)! as unknown as PricingRule;
    const fare = calculateFare({ rule, distanceMetres: metres, durationSeconds: seconds, surge: rand() < 0.2 ? 1.2 : 1, commissionEnabled: true, roundTo: 100 });
    const daysAgo = Math.floor(60 * (1 - Math.sqrt(1 - rand())));       // more rides on recent days
    const at = new Date(Date.now() - (daysAgo + 0.1) * 86_400_000 - rand() * 50_000_000);
    const cancelled = rand() < 0.13;
    const method = pick(['cash', 'cash', 'upi', 'upi', 'upi', 'card', 'wallet']);
    const t = (s: number) => new Date(at.getTime() + s * 1000);
    const q = (await one(db, `INSERT INTO fare_quotes (passenger_id, city_id, stops, route, distance_metres, duration_seconds, options, expires_at, created_at) VALUES ($1,$2,'[]','[]',$3,$4,'{}',$5,$5) RETURNING id`, [passenger, city, metres, seconds, at]))!.id;
    // History is written as finished rows; only live rides pass through the state machine.
    const ride = (await one(db, `INSERT INTO rides (code, quote_id, passenger_id, driver_id, vehicle_id, city_id, category_code, pricing_rule_id, status, pickup, pickup_address, dropoff, dropoff_address, route, distance_metres, duration_seconds, currency, fare, total_minor, payment_method,
        assigned_at, arrived_at, started_at, completed_at, cancelled_at, cancelled_by, cancel_reason, is_demo, created_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,ST_MakePoint($11,$10)::geography,$12,ST_MakePoint($14,$13)::geography,$15,$16,$17,$18,'INR',$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,true,$29) RETURNING id`,
      [`NVD${String(n + 1).padStart(6, '0')}`, q, passenger, cancelled ? null : driver.id, cancelled ? null : driver.vehicle, city, category, (rule as { id: string }).id, cancelled ? 'cancelled' : 'payment_completed', a[2], a[3], a[0], b[2], b[3], b[0], JSON.stringify([[a[2], a[3]], [b[2], b[3]]]),
        metres, seconds, JSON.stringify(fare), fare.total_minor, method, cancelled ? null : t(40), cancelled ? null : t(400), cancelled ? null : t(480), cancelled ? null : t(480 + seconds), cancelled ? t(90) : null, cancelled ? pick(['passenger', 'system']) : null, cancelled ? 'Plans changed' : null, at]))!.id;
    if (cancelled) continue;
    const paidAt = t(500 + seconds);
    const pay = (await one(db, "INSERT INTO payments (ride_id, passenger_id, method, amount_minor, currency, status, paid_at, created_at) VALUES ($1,$2,$3,$4,'INR','succeeded',$5,$5) RETURNING id", [ride, passenger, method, fare.total_minor, paidAt]))!.id;
    await db.query("INSERT INTO payment_transactions (payment_id, gateway, gateway_order_id, amount_minor, status, created_at) VALUES ($1,$2,$3,$4,'succeeded',$5)", [pay, method === 'cash' ? 'cash' : 'simulated', `seed_${n}`, fare.total_minor, paidAt]);
    for (const [kind, amount] of [['fare', fare.driver_gross_minor], ['commission', -fare.commission_minor], ['cash_collected', method === 'cash' ? -fare.total_minor : 0]] as const) {
      if (amount) await db.query("INSERT INTO driver_earnings (driver_id, ride_id, kind, amount_minor, currency, created_at) VALUES ($1,$2,$3,$4,'INR',$5)", [driver.id, ride, kind, amount, paidAt]);
    }
    if (rand() < 0.7) {
      const stars = rand() < 0.75 ? 5 : rand() < 0.7 ? 4 : 3;
      await db.query('INSERT INTO ratings (ride_id, rater_id, ratee_id, stars, created_at) VALUES ($1,$2,$3,$4,$5)', [ride, passenger, driver.id, stars, paidAt]);
      await db.query('UPDATE drivers SET rating_sum = rating_sum + $2, rating_count = rating_count + 1 WHERE user_id = $1', [driver.id, stars]);
      await db.query('INSERT INTO ratings (ride_id, rater_id, ratee_id, stars, created_at) VALUES ($1,$2,$3,5,$4)', [ride, driver.id, passenger, paidAt]);
      await db.query('UPDATE passengers SET rating_sum = rating_sum + 5, rating_count = rating_count + 1 WHERE user_id = $1', [passenger]);
    }
  }
  // Settle what the simulated drivers built up over past weeks, so balances look realistic.
  for (const d of await rows(db, "SELECT driver_id, sum(amount_minor) AS b FROM driver_earnings WHERE created_at < now() - interval '7 days' GROUP BY 1 HAVING sum(amount_minor) >= 10000")) {
    const p = (await one(db, "INSERT INTO driver_payouts (driver_id, amount_minor, currency, status, is_simulated, handled_by, settled_at, created_at) VALUES ($1,$2,'INR','paid',true,$3,now() - interval '7 days',now() - interval '8 days') RETURNING id", [d.driver_id, d.b, admin]))!.id;
    await db.query("INSERT INTO driver_earnings (driver_id, payout_id, kind, amount_minor, currency, created_at) VALUES ($1,$2,'payout',$3,'INR',now() - interval '7 days')", [d.driver_id, p, -d.b]);
  }
  await db.query('UPDATE ride_status_history h SET created_at = coalesce(r.completed_at, r.cancelled_at) FROM rides r WHERE r.id = h.ride_id');
  const disputed = await one(db, "SELECT id, passenger_id FROM rides WHERE status = 'payment_completed' AND payment_method = 'upi' ORDER BY created_at DESC LIMIT 1");
  await db.query("UPDATE rides SET status = 'disputed' WHERE id = $1", [disputed!.id]);
  await db.query("INSERT INTO support_tickets (user_id, ride_id, kind, subject, body) VALUES ($1,$2,'dispute','Charged for waiting time','Sample dispute: I was at the pickup point on time but the fare looks higher than the quote.')", [disputed!.passenger_id, disputed!.id]);
}
