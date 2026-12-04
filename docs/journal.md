# Journal integration

Based on merge c534a55. This patch uses the existing Prisma schema, auth, ownership helpers, serializers and journal ordering. No migrations or new dependencies are required.

## Files
- `apps/api/src/routes/journal.ts`: daily journal read, visit upsert/reset, add visit, unplanned edit/delete, actual visit dates.
- `apps/api/src/routes/photos.ts`: existing read plus upload, metadata update and delete.
- `apps/api/src/app.ts`: registers journalRouter.
- `apps/web/src/api/client.js`: existing JSON API wrapper now also accepts FormData.
- `apps/web/src/api/journal.js`: Journal requests.
- `apps/web/src/pages/JournalPage.jsx`: existing notebook UI connected to live API, unplanned edit/delete, photo caption/order controls.
- `apps/api/test/journal.test.ts`: integration tests against the separate test database.

## Journal-specific extensions to coordinate with Explore/Itinerary
- `GET /api/trips/:tripId/journal/dates` returns `{ dates: string[] }` with distinct visit dates, including visits outside the trip's original date range.
- `PATCH /api/events/:eventId/unplanned-visit` accepts the full Add Visit payload; updates the unplanned event metadata and visit together. It rejects planned events.
- `DELETE /api/events/:eventId/unplanned-visit` deletes only an owned unplanned event, including cascaded visit/expenses/photos. Returns 204. The general Event PATCH/DELETE routes in docs/api.md remain for the Explore team to implement without route conflicts. These journal extensions can be reconciled with the team's general endpoints later.

Photos use the Node native multipart parser (10 files per request, 10 MiB per file, 102 MiB overall body cap). Upload accepts JPEG, PNG and WebP only and checks file signatures. Visit save and photo requests are separate; if a later photo request fails, the UI reports partial completion and reloads the saved state. Manual locations require an address and both coordinates.

## Run
Use Node 24 and a running PostgreSQL server. Follow the project README to install dependencies, configure apps/api/.env, migrate the database and seed demo data. Seed only a development database: it resets the demo user and their records. Log in with the demo account and open `/trips/0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b/journal/2027-06-13`.

Run `npm run build` and `npm test` (configure a separate DATABASE_URL_TEST first). Verify refresh persistence, changed costs in Expenses, and visits/photos in Memories. This patch passed JSX/TS syntax parsing and mocked frontend HTTP/multipart checks, but the full build and live database/browser integration tests were not run in the preparation environment.

Once verified, remove `apps/web/src/mocks/journalData.js` and its demo photos if no other files reference them. The patch itself does not delete files.
