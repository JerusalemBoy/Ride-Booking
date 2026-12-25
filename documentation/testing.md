# Tests

Results on 25 December 2026:

| What | How | Result |
| --- | --- | --- |
| Fares, matching order, ride states, encryption | `npm run test:unit` | 18 of 18 pass |
| Rides, security and live updates against a real PostgreSQL and Redis | `npm run test:integration` | 46 of 46 pass |
| Shared app code | `flutter test` in `packages/mobile_core` | 6 of 6 pass |
| Passenger app, driver app | `flutter test` in each | 1 of 1 and 2 of 2 pass |
| Types and lint | `npm run typecheck`, `flutter analyze` | Clean |
| Known faults in packages | `npm audit` | 0 found |

The tests use a separate database, `navuka_test`, which they empty first.

## Journeys tried by a script in Chrome

- Both apps together: book, accept, chat, arrive, wrong code refused, right code, trip, declined payment, second try paid, rating, driver's earnings.
- Passenger: promo code, extra stop, parcel, scheduled ride, SOS, cancelling, emergency contact, support request, Hindi, dark mode, wide screen.
- Driver: registration with missing fields, then complete, and a document upload.
- Admin: all 11 pages, on a desktop and two of them at phone width in dark mode.

These scripts are not in the repository yet. Making them part of the checks is phase 9.

## Not tested

Phones and tablets, real GPS, real routes, real payments or messages, many users at once, screen readers.
