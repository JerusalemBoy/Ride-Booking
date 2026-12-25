# Tests

Results on 25 December 2026:

| What | How | Result |
| --- | --- | --- |
| Fares, matching order, ride states, encryption | `npm run test:unit` | 18 of 18 pass |
| Rides, security and live updates against a real PostgreSQL and Redis | `npm run test:integration` | 52 of 52 pass |
| Shared app code | `flutter test` in `packages/mobile_core` | 6 of 6 pass |
| Passenger app, driver app | `flutter test` in each | 1 of 1 and 2 of 2 pass |
| Website: 24 pages in light and dark, at three widths, with axe accessibility rules, links, structured data and five form journeys | `npm run check:website` | No problems |
| Types and lint | `npm run typecheck`, `flutter analyze` | Clean |
| Known faults in packages | `npm audit` | 0 found |

The tests use a separate database, `navuka_test`, which they empty first.

## Journeys tried by a script in Chrome

- Both apps together: book, accept, chat, arrive, wrong code refused, right code, trip, declined payment, second try paid, rating, driver's earnings.
- Passenger: promo code, extra stop, parcel, scheduled ride, SOS, cancelling, emergency contact, support request, Hindi, dark mode, wide screen.
- Driver: registration with missing fields, then complete, and a document upload.
- Website and admin: a message sent on the website, answered in the dashboard, and the answer read on the website.
- Admin: all 11 pages, on a desktop and two of them at phone width in dark mode.

The website journeys are part of GitHub's checks. The other scripts are not in the repository yet. Making them part of the checks is phase 9.

## Lighthouse

Measured on the built website on a cloud computer, with `SITE_LIVE=true` and Lighthouse's simulated phone. All 20 main pages, the Bengaluru page and one blog post score 97 to 100 for performance and 100 for accessibility, best practices and SEO. Real phones and networks will differ. A demonstration build scores lower on SEO on purpose, because it asks search engines not to list it.

## Not tested

Phones and tablets, real GPS, real routes, real payments or messages, many users at once, screen readers.
