# Jadoo frontend routes

This document describes the page URLs in `apps/web` and how pages link to each other. The API is described in [`api.md`](api.md).

## Files

| File | Purpose |
|---|---|
| [`apps/web/src/routes/AppRoutes.jsx`](../apps/web/src/routes/AppRoutes.jsx) | The route tree. |
| [`apps/web/src/routes/paths.js`](../apps/web/src/routes/paths.js) | URL builders. Every `Link`, `NavLink`, and `navigate()` call uses `paths.*` instead of a hand-written URL. |
| [`apps/web/src/routes/RequireAuth.jsx`](../apps/web/src/routes/RequireAuth.jsx) | Login check around every page that needs a logged-in user. |
| [`apps/web/src/layouts/MainLayout.jsx`](../apps/web/src/layouts/MainLayout.jsx) | Site navigation bar (Jadoo., My trips or ← My trips, the user's name, Log out). |
| [`apps/web/src/layouts/TripLayout.jsx`](../apps/web/src/layouts/TripLayout.jsx) | Trip header and the five trip tabs. It loads the trip and passes it to the tab pages through `useOutletContext()`. |
| `apps/web/src/pages/*.jsx` | One file per page. Pages still in development use `Placeholder` to show the URL values and navigation links. |
| `apps/web/src/pages/*.jsx` | One file per page. Login, Register, Memories, Event & gallery, and Expenses are implemented. The other pages still render `Placeholder`, which shows the URL values and the page's main links; replace it with the real page. |

## URL table

| URL | Page | Figma | Layout | Notes |
|---|---|---|---|---|
| `/` | — | — | — | Redirects to `/trips`. |
| `/login` | `LoginPage` | 01 | none | |
| `/register` | `RegisterPage` | 02 | none | `?next=<path>` is kept when switching between login and register. |
| `/trips` | `TripsPage` | 03 | Main | `?filter=upcoming\|past`. No filter means all trips. |
| `/trips/new` | `CreateTripPage` | 03 create | Main | |
| `/trips/:tripId/edit` | `EditTripPage` | 03 edit | Main | `?filter=upcoming\|past` keeps the previous filter on return. |
| `/trips/:tripId` | — | — | Main + Trip | Redirects to `explore`. |
| `/trips/:tripId/explore` | `ExplorePage` | 04 | Main + Trip | `?event=<eventId>` selects a map pin. |
| `/trips/:tripId/itinerary` | `ItineraryPage` | 05 | Main + Trip | The page picks a default day. |
| `/trips/:tripId/itinerary/:date` | `ItineraryPage` | 05 | Main + Trip | `:date` is `YYYY-MM-DD` or `unscheduled`. `?mode=walking\|cycling`; no mode means driving. |
| `/trips/:tripId/journal` | `JournalPage` | 06 | Main + Trip | The page picks a default day. |
| `/trips/:tripId/journal/:date` | `JournalPage` | 06 | Main + Trip | `?event=<eventId>` selects a place. |
| `/trips/:tripId/memories` | `MemoriesPage` | 07 | Main + Trip | `?date=YYYY-MM-DD` shows one day; no date means the whole trip. `?event=<eventId>` selects a memory. |
| `/trips/:tripId/expenses` | `ExpensesPage` | 08 | Main + Trip | `?date=YYYY-MM-DD` shows one day; no date means the whole trip. |
| `/trips/:tripId/events/:eventId` | `EventDetailPage` | 07-1 | Main | Event and photo gallery. No tab bar. |
| `/status` | `StatusPage` | — | none | Development page that checks the API connection. |
| any other URL | `NotFoundPage` | — | none | Links back to `/trips`. |

`tripId` and `eventId` are the UUIDs from the API.

## URL conventions

- **What goes in the URL.** Anything that decides what the page shows goes in the URL, so that refresh, the back button, and shared links return to the same view. That means the trip, the tab, the date, the selected event, the trip filter, and the route mode.
- **What stays out of the URL.** Form drafts, open dialogs, and edit mode.
- **Default values are left out.** `paths.trips({ filter: 'all' })` returns `/trips`, and `paths.itinerary(id, date, { mode: 'driving' })` returns a URL with no `mode`.
- **Default day.** When `:date` is missing from the Itinerary or Journal URL, the page should choose today if today is within the trip, otherwise the first day. It can then `navigate(paths.itinerary(tripId, date), { replace: true })` so the URL shows the chosen day.
- **Invalid values.** When a page loads a trip or event that the API returns as `404`, it should show a "not found" message with a link to `/trips`. It should not silently redirect.
- **Switching tabs.** The tab links go to the bare tab URL, so the date and selection of the previous tab are not carried over.

## Navigation map

| Where | Action | Destination |
|---|---|---|
| Navigation bar | Jadoo. / My trips | `paths.trips()` |
| Navigation bar | Log out | `paths.login()` (after `POST /api/auth/logout`) |
| 01 Login | Log in | `next`, or `paths.trips()` |
| 01 Login | No account yet? Create one | `paths.register({ next })` |
| 02 Register | Create account | `next`, or `paths.trips()` |
| 02 Register | Already have an account? Log in | `paths.login({ next })` |
| 03 My trips | + Create trip | `paths.newTrip()` |
| 03 My trips | Trip card: Open → | `paths.trip(tripId)` |
| 03 My trips | Happening now: Continue / Open trip | `paths.itinerary(tripId, today)` |
| 03 My trips | All / Upcoming / Past | `paths.trips({ filter })` |
| 03 Create trip | Cancel | `paths.trips()` |
| 03 Create trip | Create trip (after `POST /api/trips` succeeds) | `paths.explore(newTrip.id)` |
| Trip header | ← My trips | `paths.trips()` |
| Trip header | Explore / Itinerary / Journal / Memories / Expenses | `paths.tripTab(tripId, tab)` |
| 04 Explore | Select a map pin | `paths.explore(tripId, { event })` |
| 04 Explore | Saved event: View itinerary | `paths.itinerary(tripId, event.plannedDate)` |
| 04 Explore | Open event details | `paths.event(tripId, eventId)` |
| 05 Itinerary | Day tab | `paths.itinerary(tripId, date)` |
| 05 Itinerary | Unscheduled tab | `paths.itinerary(tripId, 'unscheduled')` |
| 05 Itinerary | Driving / Walking / Cycling | `paths.itinerary(tripId, date, { mode })` |
| 05 Itinerary | Empty day: Find a place / Explore places | `paths.explore(tripId)` |
| 06 Journal | Select a place | `paths.journal(tripId, date, { event })` |
| 07 Memories | Date picker | `paths.memories(tripId, { date })` |
| 07 Memories | Map pin or memory card | `paths.memories(tripId, { date, event })` |
| 07 Memories | Open event & gallery → | `paths.event(tripId, eventId)` |
| 07-1 Event & gallery | ← Memories | `paths.memories(tripId)` |
| 07-1 Event & gallery | Edit in Journal → | `paths.journal(tripId, visit.visitDate, { event: eventId })` |
| 08 Expenses | Date picker | `paths.expenses(tripId, { date })` |
| 08 Expenses | Missing cost: Add cost in journal → | `paths.journal(tripId, date, { event })` |

My trips loads trips for the signed-in account. After saving a new or edited trip, the form returns to My trips and loads the updated list. New trips use the Earth image as their default cover. The trip-card actions also open a confirmation before deleting the trip and its related records.

The placeholder pages link to sample records from `demo` in `pages/Placeholder.jsx`. Those ids belong to the demo data from `npm run db:seed`, so the links open real records.

## Authentication

- **Auth store.** [`stores/auth.js`](../apps/web/src/stores/auth.js) holds the logged-in user and calls `GET /api/auth/me` on first use.
- **Protected pages.** `RequireAuth` wraps the `MainLayout` group in `AppRoutes.jsx`:
  - While the check runs, it shows a loading message.
  - A user who is not logged in goes to `paths.login({ next })`, where `next` is the current path and query.
  - If any page request returns 401 later (for example, the session expired), the store marks the user as logged out and `RequireAuth` redirects the same way.
- **Login.** `LoginPage` goes to `next` after a successful login, but only when `safeNextPath()` accepts it as an internal path (it starts with `/` but not `//`). Otherwise it goes to `paths.trips()`. A user who is already logged in is redirected right away.
- **Log out.** The button in the navigation bar calls `POST /api/auth/logout`, clears the store, and goes to `paths.login()`.
- **Not done yet.** The register page is still a placeholder; after registration it should also go to `next`.
- **Register.** `RegisterPage` checks the same rules as the API (name, valid email, password of 8–128 characters with a digit) before sending, shows server field errors under each field, and offers "Log in instead" for `EMAIL_TAKEN`. After registration it goes to `next` the same way as login.

## Merging the MainPage branch

The `MainPage` branch defines its own routes in `main.jsx`. Its real pages are `src/TripsPage.jsx` and `src/CreateTripPage.jsx`, and they don't collide with the placeholders in `src/pages/`. When merging:

1. Resolve `main.jsx` by keeping this version, which only renders `<AppRoutes />`.
2. In `AppRoutes.jsx`, replace the placeholder `TripsPage` and `CreateTripPage` with the real pages. Move them into `src/pages/` if convenient.
3. Replace the hard-coded links in the real pages with `paths.*`:
   - `/trips/${city}/map` → `paths.trip(trip.id)`
   - `/trips/rome/itinerary/day-2` → `paths.itinerary(trip.id, today)`
   - `navigate('/')` after creating a trip → `navigate(paths.explore(newTrip.id))`
4. Drop `TripMapPage.jsx` and `DailyItineraryPage.jsx`. Explore and Itinerary replace them.
5. The real pages render their own navigation bar (`NavigationBar` in `TripsPage.jsx`), and `MainLayout` also renders one. Keep one of the two.
