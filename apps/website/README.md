# Website

The public website: 20 main pages, a page per city and a blog. `npm run demo` starts it at http://localhost:3001, or run `npm run website` beside a running API.

## Before it goes public

1. Fill in `src/lib/company.ts`: the registration number, and a named person as grievance officer (it now holds the company's name, with the support contacts). Check that the name and address match the company's registration. The pages mark each missing fact.
2. Have a lawyer complete the privacy policy, terms, refund policy, driver terms and the grievance page. Then set `policiesApprovedOn`.
3. Set the website values in `.env.example` where the site is built. `SITE_LIVE=true` removes the demonstration notice and lets search engines in.
4. Read the pages again. The safety, about, questions and download pages describe a demonstration in places.

Next.js reads settings from the environment or from `apps/website/.env`, not from the `.env` at the root. `npm run demo` passes the root file on.

Behind a proxy such as Nginx, set `X-Forwarded-For` to the visitor's address and `TRUST_PROXY_HOPS=1` for the API. Otherwise all visitors share one rate limit.

## Where things are

| | |
| --- | --- |
| Services, questions, blog posts | `src/content` |
| Menus and sitemap | `src/lib/pages.ts` |
| Colours | `src/app/globals.css` |
| Drawings | `src/components/vehicles.tsx`, `scene.tsx`, `city-map.tsx` |
| Forms and fares | `src/app/api` passes them to the API |

Cities, prices, peak hours and required documents come from the database. Change them in the admin dashboard or the seed data, not here.
