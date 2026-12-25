# Navuka

A ride-booking platform for bikes, autos, cars and parcels: a passenger app, a driver app, an admin dashboard, a public website and the backend behind them. It starts with Bengaluru and is built so that other cities, countries, currencies and languages are settings.

**This is a working demonstration, not a service ready for the public.** Drivers, positions, roads, messages, payments and payouts are simulated and labelled as such. It has no licence or legal approval. See [what is left](documentation/roadmap.md).

![Passenger app](documentation/images/passenger.png)
![Driver app](documentation/images/driver.png)
![Website](documentation/images/website.png)

## Run it

You need Node.js 22, Docker, and Flutter 3.44 or newer for the two apps. No accounts or API keys.

```bash
npm install
docker compose up -d postgres redis
npm run demo        # database, sample data, backend, simulated drivers, admin dashboard, website
npm run apps        # in a second terminal: both apps in a browser
```

| | Address | Sign in |
| --- | --- | --- |
| Passenger | http://localhost:5001 | Tap a demonstration account, such as Asha |
| Driver | http://localhost:5002 | Tap a demonstration account, such as Arjun |
| Website | http://localhost:3001 | No sign-in. The fare finder and forms use the same backend |
| Admin | http://localhost:3000 | `superadmin@demo.navuka.example`, password `navuka-demo` |
| API documents | http://localhost:4000/docs | |

Sign-in codes appear on the screen, because the demonstration sends no messages. Other administrators have the same password: `operations@`, `finance@`, `support@` and `verifier@`.

**Drive a trip yourself.** The 24 simulated drivers answer within seconds, so set `DEMO_DRIVERS=0` in `.env` and start the demo again. Go online as Arjun in one window, and book a Car as Rohan in the other.

**On an Android emulator:** `cd apps/passenger && flutter run`. For a phone, add your computer's address: `--dart-define=API_URL=http://192.168.1.10:4000 --dart-define=REALTIME_URL=http://192.168.1.10:4001`.

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | All backend tests |
| `npm run check:website` | Visits every page of the running website and fills in its forms. First run `npx playwright install chromium` |
| `npm run typecheck` | Checks the TypeScript code |
| `npm run db:reset` | **Empties the database** and loads the sample data again |
| `npm run apps -- --build` | Builds the apps again after a change |
| `npm run openapi` | Writes `documentation/openapi.json`. Postman can import this file |

## Where things are

```
apps/passenger, apps/driver   Flutter apps
apps/admin                    Admin dashboard (Next.js)
apps/website                  Public website (Next.js)
services/api                  REST API and ride dispatcher
services/realtime             Live updates (Socket.IO)
services/simulator            Simulated drivers
packages/shared, config       Shared backend code
packages/mobile_core          Shared app code, texts and fonts
database                      Migrations and sample data
infrastructure                Local setup; cloud setup is a later phase
tests                         Backend tests
documentation                 See below
scripts                       Setup and tools
```

## Settings

Every setting is explained in [.env.example](.env.example). The first run creates `.env` with new random secrets. Never commit it. Demo mode does not start when `NODE_ENV=production`.

## Documents

- [Architecture, database and security](documentation/architecture.md)
- [Roadmap and known limits](documentation/roadmap.md)
- [Tests and results](documentation/testing.md)
- [Legal notes for India](documentation/legal.md)
- [Brand](documentation/brand.md)
