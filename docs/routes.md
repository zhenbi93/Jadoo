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
| `apps/web/src/pages/*.jsx` | One file per page. Pages still in development render `Placeholder`, which shows the URL values and the page's main links; replace it with the real page. |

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
| `/trips/:tripId/explore` | `ExplorePage` | 04 | Main + Trip | `?event=<eventId>` selects the saved event in the editing sidebar. `?date=YYYY-MM-DD\|unscheduled` supplies new-event/return context. |
| `/trips/:tripId/itinerary` | `ItineraryPage` | 05 | Main + Trip | Replaces the URL with today during the trip, otherwise its first day. |
| `/trips/:tripId/itinerary/:date` | `ItineraryPage` | 05 | Main + Trip | `:date` is a trip date or `unscheduled`. Optional `?event=<eventId>` selects the saved event in the editing sidebar. Mode extensions remain compatible; first release UI uses driving. |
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
- **What stays out of the URL.** Form drafts, open dialogs, and edit mode. Explore protects dirty drafts for local selection, tab/link changes, browser back/forward, logout and refresh. A data-router provider supplies the navigation blocker; the existing route tree and paths remain the same.
- **Default values are left out.** `paths.trips({ filter: 'all' })` returns `/trips`, and `paths.itinerary(id, date, { mode: 'driving' })` returns a URL with no `mode`.
- **Default day.** When `:date` is missing from the Itinerary or Journal URL, the page should choose today if today is within the trip, otherwise the first day. It can then `navigate(paths.itinerary(tripId, date), { replace: true })` so the URL shows the chosen day.
- **Invalid values.** When a page loads a trip or event that the API returns as `404`, it should show a "not found" message with a link to `/trips`. It should not silently redirect.
- **Switching tabs.** The tab links go to the bare tab URL, so the date and selection of the previous tab are not carried over.
- **Planning date context.** Explicit Find a place / Return to itinerary links carry the day, including `unscheduled`. Without context a new draft defaults to Unscheduled. Editing an existing event always uses its own planned date. Closing selected-event details removes only `event`, preserving date/mode.
- **Travel date changes.** The shared header opens the date editor. Saving refreshes trip context and dependent reads. If shortening invalidates the current itinerary day, replace it with the first valid day; an invalid Explore context becomes `unscheduled`. Direct invalid day links show an error.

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
| 04 Explore | Select a map pin | `paths.explore(tripId, { event, date })` |
| 04 Explore | Saved event: View itinerary | `paths.itinerary(tripId, event.plannedDate ?? 'unscheduled')` |
| 04 Explore | Return to source itinerary | `paths.itinerary(tripId, date)` |
| 04 Explore | Open event details | `paths.event(tripId, eventId)` |
| 05 Itinerary | Day tab | `paths.itinerary(tripId, date)` |
| 05 Itinerary | Unscheduled tab | `paths.itinerary(tripId, 'unscheduled')` |
| 05 Itinerary | Select event | `paths.itinerary(tripId, date, { event })` |
| 05 Itinerary | Route mode extension | `paths.itinerary(tripId, date, { mode })`; first release uses driving |
| 05 Itinerary | Add event / Find a place | `paths.explore(tripId, { date })` |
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
- **Register.** `RegisterPage` checks the same rules as the API (name, valid email, password of 8–128 characters with a digit) before sending, shows server field errors under each field, and offers "Log in instead" for `EMAIL_TAKEN`. After registration it goes to `next` the same way as login.

## Integrating other page branches

Keep `main.jsx`'s `createBrowserRouter`/`RouterProvider` entry. Draft navigation
protection uses `useBlocker` and requires this data-router context. Add new page
routes to `AppRoutes.jsx`, using UUIDs and `paths.*` for links.

Use the completed `feature/mainpage` pages for trip management; the legacy
`MainPage` branch's city URLs and fixed Rome/day-2 links need the UUID routes above.
Explore and Itinerary provide the map and daily-plan pages. `MainLayout` supplies
the shared navigation bar, and `TripLayout` supplies the header, date editor, tabs,
and `{ trip, refreshTrip }` outlet context.

After a travel-date update, dependent reads use the refreshed trip context.
New editors should join the shared draft guard for navigation, date editing, and
logout. See [the team integration report](team-integration-report.md) for the
branch snapshot, shared-code conflicts, and data agreements.
