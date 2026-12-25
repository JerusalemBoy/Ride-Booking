# Roadmap

The brief sets ten phases. This is where each one stands.

| Phase | State | Still to do |
| --- | --- | --- |
| 1. Architecture, brand, database | Done | Trademark check |
| 2. Backend and sign-in | Working | Google and Apple sign-in, a real SMS and email provider |
| 3. Passenger app | Working | Referrals, profile photo, French and German, push notifications |
| 4. Driver app | Working | Positions while the app is in the background, subscriptions, push notifications |
| 5. Matching and live positions | Working with simulated roads | Google Maps for routes, traffic and place search |
| 6. Fares and payments | Working with a simulated gateway | Razorpay, Stripe, real payouts, tax invoices |
| 7. Admin dashboard | Working | Editing cities and service areas, report exports, screens for subscriptions |
| 8. Website | Working | A named person as grievance officer, lawyer's review of the policies, store links, Hindi, French and German |
| 9. Security and tests | Partly done | Load tests, tests on phones, outside security review, automated journeys |
| 10. Cloud and documents | Partly done | Production images, Terraform for AWS, Nginx, deployment, monitoring, backups |

Phases 5 and 6 need accounts with Google Maps and Razorpay (test keys are enough). Phase 10 needs an AWS account.

## Known limits of the working version

- Phone builds have not been run on a device or an emulator. The apps were tested in a browser. GitHub's checks build both Android packages without errors; iOS has not been built.
- The map images come from OpenStreetMap's public server, which is for light use only. Choose a tile provider before launch (`TILE_URL`).
- The Hindi text needs a review by a native speaker. Vehicle and document names, sample places and the server's own error messages are in English only.
- Emergency alerts reach the support page of the dashboard. They do not reach the police or an ambulance, and the app says so.
- A driver is checked by a person who looks at the uploaded documents, not by a government service.
- The website is in English only. Its policies are drafts that no lawyer has read, and the missing company facts are marked on the pages.
- Answers to website messages are read on the website with a reference. No email is sent until an email provider is connected.
- Referral and subscription tables exist without any screens.
