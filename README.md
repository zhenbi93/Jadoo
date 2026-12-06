# Jadoo

Jadoo is a personal travel notebook. You plan a trip on a map, arrange it day by day, record what actually happened, and look back on it through a memory board and an expense overview. The designs are in the CS409 Figma prototype.

## Status

| Screen (Figma) | Page | Status |
|---|---|---|
| 01 Welcome back | `/login` | Done |
| 02 Create account | `/register` | Done |
| 03 My trips | `/trips`, `/trips/new` | Placeholder |
| 04 Explore | `/trips/:tripId/explore` | Implemented: real map/search, manual pins, shared event editor and draft protection |
| 05 Daily itinerary | `/trips/:tripId/itinerary` | Implemented: day/unscheduled lists, ordering, move dialogs and driving route |
| 06 Travel journal | `/trips/:tripId/journal` | Placeholder |
| 07 Memory board | `/trips/:tripId/memories` | Done |
| 07-1 Event & gallery | `/trips/:tripId/events/:eventId` | Done |
| 08 Expense overview | `/trips/:tripId/expenses` | Done |

The navigation bar and the trip header follow the Figma design on every page. Placeholder pages show their URL values and their main links, so you can click through the whole app.

The API implements authentication, trip management, planned-event CRUD,
day summaries and ordering, journal, memories, expenses, event details, and photo files.
The shared event form, planning detail/edit/move/delete dialogs, and trip-header
travel-date editor call the real API. Explore uses Google Maps/Places; Itinerary
saves stop order and calculates driving routes on demand with a persisted cache.
The other endpoints in [`docs/api.md`](docs/api.md) are designed but not implemented yet.

The planner supports the existing four categories, manual stop order, scheduled
and unscheduled events, and driving routes. Additional categories, walking/cycling
controls, automatic stop optimization, and a timed itinerary are future extensions.
Planning edits preserve actual visits, photos, reflections, and spending.

Design references: [04 Map event planner](https://www.figma.com/design/tFgt8snfmiLMgxVnarS7sQ/CS409_Prototype?node-id=2836-13928)
and [05 Daily itinerary](https://www.figma.com/design/tFgt8snfmiLMgxVnarS7sQ/CS409_Prototype?node-id=2836-14577).

## Tech stack

- `apps/web`: React 19, Vite, React Router, Zustand, Tailwind CSS, and the Google Maps JavaScript API.
- `apps/api`: Express 5, TypeScript, Zod, and Prisma 6 with PostgreSQL. Logins use an httpOnly session cookie. Photos are stored in PostgreSQL.
- Node.js 24 and npm workspaces. The web app reaches the API through Vite's proxy at `/api`.

## Getting started

You need Node.js 24 and a running PostgreSQL server.

1. Install dependencies and create the API and web environment files (existing values are preserved):

   ```sh
   nvm use
   npm ci
   npm run setup
   ```

2. Create two databases, one for development and one for the tests:

   ```sh
   createdb jadoo
   createdb jadoo_test
   ```

3. In `apps/api/.env`, set `DATABASE_URL` and `DATABASE_URL_TEST` to those databases. With a Homebrew PostgreSQL the user is usually your macOS user name with no password, for example `postgresql://<user>@127.0.0.1:5432/jadoo`.

4. Create the tables and load the demo data:

   ```sh
   npm run db:migrate
   npm run db:seed
   ```

5. Start the API and the web app:

   ```sh
   npm run dev
   ```

6. Open [http://127.0.0.1:5173](http://127.0.0.1:5173) and log in with the demo account: `alex@example.com`, password `jadoo-demo-2027`.

### Optional project-local PostgreSQL

If PostgreSQL is not installed, `npm run db:local` starts PostgreSQL 17 from the
pinned development dependency and creates the two databases named in
`apps/api/.env`. Both URLs must use localhost, the same port/user/password, and
different database names. Data persists in the Git-ignored `.local/postgres/`
directory. This does not change the deployed database or Prisma schema.

Keep that command running in a terminal. In another terminal, apply the existing
migrations with `npm exec --workspace @travel-notebook/api -- prisma migrate deploy`,
then run `npm run db:seed` on a fresh development database and `npm run dev`.
The seed command resets the demo account; it is not needed on every startup.

`npm run db:local:status` checks both database connections. Ctrl+C in the database
terminal, or `npm run db:local:stop`, stops only the project-local cluster and
retains its data. Starting again reuses the same cluster and databases.

On a restricted macOS execution host, `initdb` may fail with `shmget: Operation
not permitted`. Start `npm run db:local` from a normal local terminal in that
case; directory write access alone does not grant System V shared-memory access.

If the host restricts watcher IPC or native filesystem watches, use
`JADOO_POLLING=1 npm run dev:plain`. The web app uses polling and the API runs
without automatic restart; restart the command after changing API code. The
normal `npm run dev` command remains available with automatic API reloads.

The demo trip "A Roman holiday" matches the Figma prototype. Try its [memory board](http://127.0.0.1:5173/trips/0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b/memories?date=2027-06-13) and [expense overview](http://127.0.0.1:5173/trips/0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b/expenses?date=2027-06-13).

To stop the servers, press Ctrl+C in the terminal that runs `npm run dev`.

## Configuration

The API and the web app each have their own environment file. The `.env.example` files are templates that are committed. The real files hold your own values and are ignored by git.

| File | Read by | Contents |
|---|---|---|
| `apps/api/.env` (from `apps/api/.env.example`) | the API, on the server | `PORT`, `HOST`, `DATABASE_URL`, `DATABASE_URL_TEST`, `COOKIE_SECURE`, `GOOGLE_MAPS_SERVER_KEY` |
| `apps/web/.env.local` (from `apps/web/.env.example`) | Vite, in the browser | `VITE_GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_MAP_ID` |

- Vite puts every `VITE_` variable into the JavaScript that browsers download, so never put secrets such as database passwords in `apps/web`.
- The API reads only `apps/api/.env`, not `.env.local`.
- After changing an environment file, restart `npm run dev`.

### Google Maps

The memory board uses the Google Maps JavaScript API in the browser.

1. In the [Google Cloud Console](https://console.cloud.google.com/), enable **Maps JavaScript API** and **Places API (New)** for the planning search, and create a browser API key. A [Maps Demo Key](https://developers.google.com/maps/documentation/javascript/demo-key) can also be used for supported development features.
2. Restrict the browser key to the websites that use it, for example `http://127.0.0.1:5173/*` and `http://localhost:5173/*`, and to Maps JavaScript API and Places API (New).
3. Copy `apps/web/.env.example` to `apps/web/.env.local` and set `VITE_GOOGLE_MAPS_API_KEY`. Leave `VITE_GOOGLE_MAPS_MAP_ID` empty to use Google's `DEMO_MAP_ID` during development.
4. Restart `npm run dev`.

Without a key, the memory board still works and shows the memory cards as a grid instead of a map.

Maps default to English (`en`, US region), and Places text search requests `en-US`. Both planner and memory maps share `apps/web/src/lib/googleMaps.js`. Fully reload the browser after changing SDK locale settings; existing saved event names are unchanged. Search still uses the trip location as its geographic bias.

`GOOGLE_MAPS_SERVER_KEY` in `apps/api/.env` is a separate key for the route calculation of screen 05. Click **Update route** to compute; normal page reads reuse the cache without calling Google.
Enable **Routes API** for that server key and restrict it to Routes API and the
server's public egress IP. A website restriction is for the browser key, not this
server-side request.

`npm run check:google` makes one explicit driving-route request and checks for
distance, duration and an encoded polyline. `npm run check:google:browser` serves
a temporary diagnostic at `http://127.0.0.1:5173` that loads a real map and makes
one Places search. Stop Vite before using that diagnostic, then stop the
diagnostic before restarting Vite. These checks use Google services and their
normal quotas/billing; no key is printed. They are not part of `npm test`.

## Commands

Run these from the repository root.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API on port 3001 and the web app on port 5173 |
| `npm run setup` | Creates API `.env` and web `.env.local` from templates without replacing existing values |
| `npm run db:local` | Starts optional project-local PostgreSQL; keeps data across restarts |
| `npm run db:local:status` / `npm run db:local:stop` | Checks connections / stops the local cluster without deleting data |
| `npm run dev:plain` | Runs the API without watcher IPC; supports `JADOO_POLLING=1` for web polling |
| `npm run check:google` / `npm run check:google:browser` | Explicit Routes / browser Maps + Places smoke checks |
| `npm run db:migrate` | Applies migrations; after editing `schema.prisma`, also creates a new migration |
| `npm run db:seed` | Deletes and recreates the demo account and its trips, so it also resets the demo data |
| `npm test` | Runs web unit/component tests and API regression tests sequentially. Real-API tests migrate `DATABASE_URL_TEST`; API fixtures reset its demo data |
| `npm run build` | Builds both apps |

The [status page](http://127.0.0.1:5173/status) checks that the web app can reach the API. You can also open the [health endpoint](http://127.0.0.1:3001/api/health) directly.

## Project structure

```
apps/
  api/
    prisma/       schema.prisma, migrations, seed.ts, and the demo photos
    src/
      routes/     Express routes (auth, trips, events, photos, planner)
      services/   Planning, route, memory and expense calculations
      lib/        Sessions, passwords, errors, ownership checks, JSON shapes
    test/         Unit and integration tests
  web/
    src/
      routes/     Route tree, URL builders (paths.js), login check
      layouts/    Navigation bar and trip header
      pages/      One file per page
      components/ Shared and page-specific components
      api/        Functions that call the API
      stores/     Logged-in user
    test/         Frontend unit and real-API component workflows
docs/
  api.md          REST API contract
  routes.md       Page URLs, navigation, and authentication
  manual-regression.md      Planner manual acceptance steps
  team-integration-report.md  Branch integration risks and shared contracts
```

## Deployment

The app deploys as one Node service plus a PostgreSQL database. After `npm run build`, the API server also serves the built web app from `apps/web/dist`, so pages and `/api` share one origin and the session cookie works without CORS. Photos are stored in the database, so no file storage is needed.

Example for [Render](https://render.com) (other Node hosts work the same way):

1. Create a PostgreSQL database and copy its connection URL.
2. Create a Web Service from this repository's `main` branch:
   - Build command: `npm ci && npm run build && npm exec -w @travel-notebook/api -- prisma migrate deploy`
   - Start command: `npm start -w @travel-notebook/api`
3. Set these environment variables:

   | Variable | Value |
   |---|---|
   | `NODE_VERSION` | `24` |
   | `HOST` | `0.0.0.0` |
   | `DATABASE_URL` | the database URL from step 1 |
   | `COOKIE_SECURE` | `true` |
   | `GOOGLE_MAPS_SERVER_KEY` | server key with the Routes API enabled |
   | `VITE_GOOGLE_MAPS_API_KEY` | browser key; it is built into the web app, so redeploy after changing it |
   | `VITE_GOOGLE_MAPS_MAP_ID` | optional |

   The host sets `PORT`.
4. In the Google Cloud Console, add `https://<your-service>.onrender.com/*` to the browser key's allowed HTTP referrers.

## Troubleshooting

- **`Port 5173 is already in use`**: another `npm run dev` is still running. Stop it, or use the one that is already running.
- **The API exits with a `DATABASE_URL` error**: create `apps/api/.env` with `npm run setup` and set `DATABASE_URL`.
- **`Can't reach database server`**: start PostgreSQL, for example with `brew services start postgresql`.
- **The map does not appear**: check that the key is in `apps/web/.env.local` (not in `apps/api`) under `VITE_GOOGLE_MAPS_API_KEY`, that the Maps JavaScript API is enabled for it, and that you restarted `npm run dev`. The browser console shows Google's error message if the key is rejected.
- **You are sent to the login page**: the session expired or the demo data was reset with `npm run db:seed`. Log in again.

## Documentation

- [`docs/api.md`](docs/api.md): REST API contract (endpoints, objects, error codes).
- [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma): PostgreSQL data model.
- [`docs/routes.md`](docs/routes.md): page URLs, navigation, authentication, and the shared router entry.
- [`docs/manual-regression.md`](docs/manual-regression.md): manual acceptance steps and expected results for the planner and itinerary.
- [`docs/team-integration-report.md`](docs/team-integration-report.md): branch integration risks, shared data contracts, and cross-page acceptance flows.

## Destination data

The trip form uses a local snapshot of [GeoNames](https://www.geonames.org/export) data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The data is filtered to the `cities500` list and grouped by country and first-level administrative division. Places without a matching division appear under “No province / region listed.”

To rebuild the country and city lists, download `countryInfo.txt`, `admin1CodesASCII.txt`, and `cities500.zip` from the [GeoNames export directory](https://download.geonames.org/export/dump/) into one folder and run `python3 scripts/prepare-trip-locations.py /path/to/downloads`.
