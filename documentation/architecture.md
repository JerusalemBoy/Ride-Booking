# Architecture

```mermaid
flowchart LR
  P[Passenger app<br/>Flutter] --> API
  D[Driver app<br/>Flutter] --> API
  A[Admin dashboard<br/>Next.js] --> API
  W[Public website<br/>Next.js] --> API
  P <--> RT[Realtime service<br/>Socket.IO]
  D <--> RT
  A <--> RT
  API[API<br/>Express, REST] --> PG[(PostgreSQL<br/>PostGIS)]
  API --> R[(Redis)]
  DIS[Dispatcher] --> PG
  DIS --> R
  RT --> PG
  R --> RT
  SIM[Simulated drivers<br/>demo only] --> API
  SIM --> RT
```

| Part | Job |
| --- | --- |
| `services/api` | Every business rule: sign-in, fares, booking, trips, payments, administration. OpenAPI at `/docs`. |
| Dispatcher (`services/api/src/dispatcher.ts`) | Finds drivers for waiting rides. Several copies can run at once. |
| `services/realtime` | Pushes changes to apps and receives driver positions. Holds no business rules. |
| `services/simulator` | Plays 24 drivers. It uses the same public API as the driver app. |
| `packages/shared`, `packages/config` | Ride states, distances and events; settings, database, encryption and tokens. |
| `packages/mobile_core` | What the two Flutter apps share: design, API client, live connection, maps, text in English and Hindi. |

## Decisions that matter

**The server sets the price.** An app asks for a quote, and the server stores it for 10 minutes. Booking names the quote and the vehicle type; a price sent by an app is ignored. The fare agreed is the fare paid, except for waiting beyond the free time, or a lower fare if the trip ends more than 500 m early.

**One driver gets a ride.** Accepting locks the ride row, and unique indexes allow one live ride per driver and per passenger. A test has 30 drivers accept at the same moment and checks that one wins.

**The database guards the ride states.** A trigger refuses any change that is not in the `ride_transitions` table, and writes every change to the history. Code cannot skip a step by mistake.

```mermaid
stateDiagram-v2
  [*] --> requested: scheduled
  [*] --> searching
  requested --> searching
  searching --> driver_assigned
  driver_assigned --> driver_approaching
  driver_approaching --> driver_arrived
  driver_arrived --> otp_verified
  otp_verified --> ride_started
  ride_started --> in_progress
  in_progress --> completed
  completed --> payment_pending
  payment_pending --> payment_completed
  payment_completed --> disputed
  disputed --> refunded
```

A driver who gives up sends the ride back to `searching`. A ride can become `cancelled` until the trip starts.

**Matching.** The search starts at 2 km and widens in 2 km steps to 8 km. Up to three drivers are asked at a time, for 20 seconds each. The order depends on time to pickup, rating and time since the last trip. A driver must be online, approved, have valid documents and permit, drive the right vehicle type, have a recent position and not be blocked by the passenger.

**Money is whole paise.** No floating point. Driver earnings and the audit log can only be added to, never edited.

**Live updates are hints.** A message says "ride X changed"; the app then reads the ride from the API. If the live connection drops, the apps still refresh on a timer.

**Outside services sit behind one file each.** Maps (`domain/maps.ts`), payments (`domain/payments.ts`) and messages (`domain/notify.ts`). Demo mode uses simulations. Without demo mode and without a provider, the API says plainly that the service is not configured.

**The website holds no data.** Its server reads cities, prices and fares from the API, so a price or a closed vehicle type changes on the site within a minute. Fares are offered between listed places only, and each route is kept for a day, so that visitors cannot run up a bill with a map provider. Driver sign-up uses the same endpoints as the driver app.

## Database

PostgreSQL 16 with PostGIS, in `database/migrations`:

| Migration | Tables |
| --- | --- |
| 001 Foundation | Countries, cities, service areas, places, vehicle categories, users, sign-in codes, refresh tokens, roles, permissions, administrators, audit log |
| 002 People and pricing | Passengers, places, emergency contacts, drivers, documents, vehicles, positions, prices, peak hours, revenue models, subscriptions |
| 003 Rides | Promotions, quotes, rides, stops, transitions, history, offers, track points, messages, shared trips, ratings, blocks, incidents, support |
| 004 Money and messages | Payments, gateway events, refunds, cancellation charges, driver earnings, payouts, referrals, notifications |
| 005 Compliance | The rules that decide whether a driver may go online |
| 006 Website | Messages sent from the website |

A country row holds its currency, phone format, languages, emergency number, and surge and commission limits. A city row holds its time zone, boundary, vehicle types and prices. So opening a city is data, not code. France and Germany exist as rows and are switched off.

## Security

- **Sign-in:** one-time codes, hashed, five tries, limited per number and per address. Access tokens last 15 minutes. Refresh tokens work once; using an old one signs the device out.
- **Administrators:** password plus authenticator code, locked after five failures. Five roles with separate permissions. Phone numbers are masked for roles that do not need them. The browser never holds the token; it stays in an httpOnly cookie.
- **Data:** card and bank details never reach the API. Document numbers are cut to four characters. Uploads are checked by content, not by name.
- **Payment events:** signed, checked over the raw bytes, and applied once.
- **Secrets:** environment variables only. `.env` is generated with random values and ignored by Git. Demo mode refuses to start in production.

An outside security review has not been done.
