# Jadoo

Jadoo is a personal travel notebook. You plan a trip on a map, arrange it day by day, record what actually happened, and look back on it through a memory board and an expense overview. The designs are in the CS409 Figma prototype.

## Status

| Screen (Figma) | Page | Status |
|---|---|---|
| 01 Welcome back | `/login` | Working form; the Figma design is not applied yet |
| 02 Create account | `/register` | Placeholder |
| 03 My trips | `/trips`, `/trips/new`, `/trips/:tripId/edit` | Lists, creates, edits, and deletes trips for the signed-in account |
| 04 Explore | `/trips/:tripId/explore` | Placeholder |
| 05 Daily itinerary | `/trips/:tripId/itinerary` | Placeholder |
| 06 Travel journal | `/trips/:tripId/journal` | Placeholder |
| 07 Memory board | `/trips/:tripId/memories` | Done |
| 07-1 Event & gallery | `/trips/:tripId/events/:eventId` | Done |
| 08 Expense overview | `/trips/:tripId/expenses` | Done |

The navigation bar and the trip header follow the Figma design on every page. Placeholder pages show their URL values and their main links, so you can click through the whole app.

The API implements authentication, trip management, memories, expenses, event details, and photo files. The other endpoints in [`docs/api.md`](docs/api.md) are designed but not implemented yet.

## Tech stack

- `apps/web`: React 19, Vite, React Router, Zustand, Tailwind CSS, and the Google Maps JavaScript API.
- `apps/api`: Express 5, TypeScript, Zod, and Prisma 6 with PostgreSQL. Logins use an httpOnly session cookie. Photos are stored in PostgreSQL.
- Node.js 24 and npm workspaces. The web app reaches the API through Vite's proxy at `/api`.

## Getting started

You need Node.js 24 and a running PostgreSQL server.

1. Install dependencies and create `apps/api/.env`:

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

The demo trip "A Roman holiday" matches the Figma prototype. Try its [memory board](http://127.0.0.1:5173/trips/0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b/memories?date=2027-06-13) and [expense overview](http://127.0.0.1:5173/trips/0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b/expenses?date=2027-06-13).

To stop the servers, press Ctrl+C in the terminal that runs `npm run dev`.

## Configuration

The API and the web app each have their own environment file. The `.env.example` files are templates that are committed. The real files hold your own values and are ignored by git.

| File | Read by | Contents |
|---|---|---|
| `apps/api/.env` (from `apps/api/.env.example`) | the API, on the server | `PORT`, `DATABASE_URL`, `DATABASE_URL_TEST`, `COOKIE_SECURE`, `GOOGLE_MAPS_SERVER_KEY` |
| `apps/web/.env.local` (from `apps/web/.env.example`) | Vite, in the browser | `VITE_GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_MAP_ID` |

- Vite puts every `VITE_` variable into the JavaScript that browsers download, so never put secrets such as database passwords in `apps/web`.
- The API reads only `apps/api/.env`, not `.env.local`.
- After changing an environment file, restart `npm run dev`.

### Google Maps

The memory board uses the Google Maps JavaScript API in the browser.

1. In the [Google Cloud Console](https://console.cloud.google.com/), enable the **Maps JavaScript API** and create an API key. A [Maps Demo Key](https://developers.google.com/maps/documentation/javascript/demo-key) also works for development.
2. Restrict the key to the websites that use it, for example `http://127.0.0.1:5173/*` and `http://localhost:5173/*`, and to the Maps JavaScript API.
3. Copy `apps/web/.env.example` to `apps/web/.env.local` and set `VITE_GOOGLE_MAPS_API_KEY`. Leave `VITE_GOOGLE_MAPS_MAP_ID` empty to use Google's `DEMO_MAP_ID` during development.
4. Restart `npm run dev`.

Without a key, the memory board still works and shows the memory cards as a grid instead of a map.

`GOOGLE_MAPS_SERVER_KEY` in `apps/api/.env` is a separate key for the route calculation of screen 05, which is not implemented yet.

## Commands

Run these from the repository root.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API on port 3001 and the web app on port 5173 |
| `npm run setup` | Creates `apps/api/.env` from the example if it does not exist |
| `npm run db:migrate` | Applies migrations; after editing `schema.prisma`, also creates a new migration |
| `npm run db:seed` | Deletes and recreates the demo account and its trips, so it also resets the demo data |
| `npm test` | Runs the API unit and integration tests. The integration tests migrate the `DATABASE_URL_TEST` database and reset its demo data |
| `npm run build` | Builds both apps |

The [status page](http://127.0.0.1:5173/status) checks that the web app can reach the API. You can also open the [health endpoint](http://127.0.0.1:3001/api/health) directly.

## Project structure

```
apps/
  api/
    prisma/       schema.prisma, migrations, seed.ts, and the demo photos
    src/
      routes/     Express routes (auth, trips, events, photos)
      services/   Memory and expense calculations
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
docs/
  api.md          REST API contract
  routes.md       Page URLs, navigation, and authentication
```

## Troubleshooting

- **`Port 5173 is already in use`**: another `npm run dev` is still running. Stop it, or use the one that is already running.
- **The API exits with a `DATABASE_URL` error**: create `apps/api/.env` with `npm run setup` and set `DATABASE_URL`.
- **`Can't reach database server`**: start PostgreSQL, for example with `brew services start postgresql`.
- **The map does not appear**: check that the key is in `apps/web/.env.local` (not in `apps/api`) under `VITE_GOOGLE_MAPS_API_KEY`, that the Maps JavaScript API is enabled for it, and that you restarted `npm run dev`. The browser console shows Google's error message if the key is rejected.
- **You are sent to the login page**: the session expired or the demo data was reset with `npm run db:seed`. Log in again.

## Documentation

- [`docs/api.md`](docs/api.md): REST API contract (endpoints, objects, error codes).
- [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma): PostgreSQL data model.
- [`docs/routes.md`](docs/routes.md): page URLs, navigation map, and authentication.

## Destination data

The trip form uses a local snapshot of [GeoNames](https://www.geonames.org/export) data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The data is filtered to the `cities500` list and grouped by country and first-level administrative division. Places without a matching division appear under “No province / region listed.”

To rebuild the country and city lists, download `countryInfo.txt`, `admin1CodesASCII.txt`, and `cities500.zip` from the [GeoNames export directory](https://download.geonames.org/export/dump/) into one folder and run `python3 scripts/prepare-trip-locations.py /path/to/downloads`.
