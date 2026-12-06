# Travel Journal — Jadoo

## Overview

The Travel Journal (Screen 06) allows users to document what actually happened during a trip, rather than simply following the original itinerary. Users can record planned and spontaneous visits, track expenses, upload photos, write personal reflections, and customize the appearance of their journal.

The Journal preserves the original travel plan while sharing persisted visit, photo, and expense data with the Memory Board and Expense Overview.

## Features

### Daily journal and event management

- Browse journal entries using the date cards, previous/next buttons, trip progress indicator, or **Jump to** date selector.
- View activities planned for the selected day and activities actually visited on that day, including visits outside the original trip dates.
- Select an event in the left panel to display its details on the right.
- Record a planned event as visited or skipped, or reset it to planned without deleting its original itinerary information.
- Create spontaneous activities through **Add Visit**, and edit or delete unplanned events.
- Access event actions through the hover menu (`⋯`) or by right-clicking an event. Planned events can be edited; unplanned events can be edited or deleted. Deletion requires confirmation.

Event indicators:

| Indicator | Meaning |
| --- | --- |
| Green circle with a white check | Visited planned event |
| Blue circle | Planned event without a recorded visit |
| Gray circle | Skipped event |
| Orange circle | Unplanned event |

### Custom event ordering

Users can freely reorder events within a day by dragging the six-dot handle. Keyboard users can focus the handle and press the up/down arrow keys to reorder entries.

The initial list follows the existing server-side journal order: scheduled events first in itinerary order, then other visits ordered by visit time (entries without a time come last). After a user reorders a day, its custom order takes precedence. New entries are appended to an existing custom order, and deleted entries are omitted.

Journal ordering is independent of the itinerary. Changing it does not change the itinerary's `sortOrder`, route, or planned schedule. The currently selected event remains open when its position changes.

### Add Visit and location search

The **Location / address** input in Add Visit supports Google Places autocomplete. Selecting a suggestion fills the address, place/event name, coordinates, and Google Place ID. Users can then personalize the event name without changing the selected location.

A visit can also be entered manually using an address and valid latitude/longitude coordinates. Visit time is optional. The form also supports a category, actual cost, expense items, and reflection.

### Photos

- Display photos in a large 16:9 carousel, with semi-transparent navigation arrows that appear on hover or keyboard focus on desktop.
- Upload multiple photos while editing an entry and immediately preview the first newly selected photo.
- Add captions, reorder photos, and remove individual photos.
- Display the saved caption beneath its corresponding photo in view mode.
- Persist photo changes when the user selects **Save changes**.

Supported formats are JPEG, PNG, and WebP. Each file can be at most 10 MiB; the API accepts up to 10 photos per upload request. Captions are limited to 200 characters.

### Expenses

Estimated Cost comes from the original plan. Actual Cost represents the amount spent during the visit.

- Without expense items, Actual Cost is manually editable and may be left unrecorded.
- With expense items, Actual Cost is calculated automatically and becomes read-only in the editor.
- Adding, editing, or removing expense items updates the total immediately. Removing every item restores manual amount entry.
- Skipped visits have an actual cost of zero and no expense items. Budget comparisons are not displayed for skipped visits.

Each expense item has a label, quantity, and unit price. The total is calculated as:

```text
Actual Cost = sum(quantity × unit price)
```

Amounts are represented as integer cents in the API and database to avoid floating-point accumulation errors. `null` represents an unrecorded amount; `0` represents no spending. The currency comes from `Trip.currency`; the Journal does not change the trip currency or perform exchange-rate conversion.

### Notes and reflections

- **Original Notes:** displays the original planning note for planned events without modifying it.
- **My Reflection:** stores the user's personal description of the visit and expands with the content instead of reserving a fixed-height writing area.
- On wide screens, Estimated Cost, Actual Cost, and Original Notes share a row in approximately 25% / 25% / 50% proportions. Original Notes is styled as a sticky note, with internal scrolling for longer notes. On narrower screens, the layout stacks or wraps.
- Expense Details and My Reflection occupy separate full-width sections so longer content does not compete with the photo area.

### Personalization

The **Customize** panel provides live changes to font style, ink color, and paper color, with a reset option. The default appearance uses the original font style, Midnight ink (`#142C4D`), and Ivory paper (`#FFFDF6`) on a white page background.

Section headings use the selected ink color; body text uses its complementary hue. Estimated and Actual Cost use paired complementary colors for both their text and backgrounds. Functional status colors remain distinct. The left panel includes destination-specific postage stamps and SVG landmark artwork, with a generic illustration for unsupported countries.

## Implementation

### Frontend

The Journal is implemented in `apps/web/src/pages/JournalPage.jsx` using React, React Router, and Tailwind CSS. It receives trip information from the shared Trip layout and uses the API client to load and save journal data.

The page route is:

```text
/trips/:tripId/journal/:date?event=:eventId
```

Both the date path segment and the selected event query parameter are optional. The default day is today if it falls within the trip; otherwise it is the trip start date.

Daily lists and event details are cached in memory for smoother navigation. Adjacent daily lists are prefetched, and the entry panel retains its measured height while new content loads. Successful mutations invalidate cached data and trigger a refresh.

### Backend API

All endpoints below use the `/api` prefix and require authentication and ownership of the relevant trip, event, or photo.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/trips/:tripId/journal?date=YYYY-MM-DD` | Retrieve daily journal events |
| GET | `/api/trips/:tripId/journal/dates` | Retrieve recorded visit dates |
| GET | `/api/events/:eventId` | Retrieve event details, expenses, and photo metadata |
| POST | `/api/trips/:tripId/visits` | Create an unplanned event and visit |
| PUT | `/api/events/:eventId/visit` | Create or replace a visit and its expense items |
| DELETE | `/api/events/:eventId/visit` | Reset a planned event to its original plan |
| PATCH | `/api/events/:eventId/unplanned-visit` | Update an unplanned event and its visit |
| DELETE | `/api/events/:eventId/unplanned-visit` | Delete an unplanned event and related records |
| POST | `/api/events/:eventId/photos` | Upload photos using multipart form data (`photos` field) |
| GET | `/api/photos/:photoId/file` | Retrieve photo bytes |
| PATCH | `/api/photos/:photoId` | Update caption or display order |
| DELETE | `/api/photos/:photoId` | Remove a photo |

The backend uses Express, TypeScript, Zod validation, and Prisma with PostgreSQL. Visit and expense updates are transactional, and the backend validates the itemized expense total. Photo operations use separate requests; if a photo operation fails after a visit is saved, the UI reports partial completion and reloads the saved state.

### Data storage

| Data | Storage |
| --- | --- |
| Trip and original plan | PostgreSQL `Trip` and `Event` |
| Visit date/time, status, actual cost, reflection | PostgreSQL `Visit` |
| Itemized expenses | PostgreSQL `ExpenseItem` |
| Photo bytes, captions, and photo order | PostgreSQL `Photo` |
| Journal appearance | Browser `localStorage`, per trip |
| Custom daily event order | Browser `localStorage`, per trip and date |

`Event.origin` distinguishes planned from unplanned events; visit status is a separate concept. Resetting a planned visit removes its actual visit and expense items but preserves the event, planning information, and photos. Deleting an unplanned event cascades to its visit, expenses, and photos.

The browser preference keys are `jadoo:journal:appearance:v1:<tripId>` and `jadoo:journal:day-order:v1:<tripId>`. These preferences survive refreshes but are not synchronized across browsers or devices.

### Main files

| File | Responsibility |
| --- | --- |
| `apps/web/src/pages/JournalPage.jsx` | Journal UI, customization, forms, photo carousel, and reordering |
| `apps/web/src/api/journal.js` | Journal and photo API requests |
| `apps/web/src/api/client.js` | Shared HTTP client, including multipart requests |
| `apps/api/src/routes/journal.ts` | Journal and visit endpoints |
| `apps/api/src/routes/photos.ts` | Photo upload, retrieval, updates, and deletion |
| `apps/api/src/app.ts` | Router registration |
| `apps/api/src/lib/journalOrder.ts` | Default server-side event ordering |
| `apps/api/prisma/schema.prisma` | Shared database schema |
| `apps/api/test/journal.test.ts` | Journal integration tests |

## Local development

Requires Node.js 24, npm, and a running PostgreSQL server. From the repository root:

```sh
npm ci
npm run setup
```

Create the development and test databases (`jadoo` and `jadoo_test`) if they do not already exist. Configure `apps/api/.env` with your own database credentials:

```dotenv
PORT=3001
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@127.0.0.1:5432/jadoo
DATABASE_URL_TEST=postgresql://postgres:YOUR_PASSWORD@127.0.0.1:5432/jadoo_test
COOKIE_SECURE=false
GOOGLE_MAPS_SERVER_KEY=
```

For location autocomplete, enable Maps JavaScript API and Places API (New) in Google Cloud. Configure a restricted browser API key in `apps/web/.env.local`:

```dotenv
VITE_GOOGLE_MAPS_API_KEY=YOUR_BROWSER_KEY
VITE_GOOGLE_MAPS_MAP_ID=
```

The server-side Routes API key is not required for Journal. Do not commit real environment files or credentials.

```sh
npm run db:migrate
npm run db:seed
npm run dev
```

Open <http://localhost:5173> and sign in with the seeded demo account (`alex@example.com` / `jadoo-demo-2027`). Select **A Roman holiday**, open Journal, and navigate to June 13, 2027.

Run the seed command only when initializing or intentionally resetting demo data: it deletes and recreates the demo account and its trips.

## Testing

```sh
npm run build
npm test
```

Configure a separate `DATABASE_URL_TEST` before running integration tests. Existing Journal integration tests cover daily reads, authentication and date validation, skipped/reset behavior, and unplanned visit CRUD with expenses and photos.

Manual browser verification checklist:

- [ ] Switch dates repeatedly; verify that the notebook does not flash or show a false empty state.
- [ ] Edit a planned event using its menu and confirm the original plan remains intact.
- [ ] Add, edit, and delete an unplanned visit; verify the saved records after refresh.
- [ ] Search a location and change its event name independently.
- [ ] Drag events into a new order; refresh and verify the order is retained without affecting Itinerary.
- [ ] Upload photos, verify the new preview is selected, save captions, reorder and remove photos.
- [ ] Verify itemized expense calculation, manual amount entry, zero amounts, and skipped events.
- [ ] Customize and reset the journal; verify preferences survive refresh.
- [ ] Check that saved photos and expenses are reflected in Memory Board and Expense Overview.
- [ ] Check narrow-screen layouts and long notes/reflections.

## Current limitations

- Journal appearance and custom event ordering are local browser preferences rather than server-synchronized settings.
- Event reordering supports desktop drag-and-drop and keyboard controls; dedicated touch dragging is not implemented.
- The Journal uses a single trip currency and the existing two-decimal amount representation.
- Location autocomplete requires a configured Google Maps browser key; manual location entry remains available.
- Full browser and live database integration verification should be completed in the target development environment. The checklist above is not a claim that those tests have passed.
