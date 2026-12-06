# Jadoo REST API

This document is the contract between `apps/web` and `apps/api`. The data model lives in [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma).

Google Maps display and place search run in the browser. The API only calls Google for routes, because that call needs a server-side key.

Implemented: authentication, trip details and updates, planned-event CRUD,
day summaries and ordering, cached-route reads and explicit route calculation,
memories, expenses, event details, and photo reads. Trip list/create/delete,
Journal writes, and photo writes below are planned contracts for other features.

## Contents

- [Conventions](#conventions)
- [Shared objects](#shared-objects)
- [Authentication](#authentication) — screens 01, 02
- [Trips](#trips) — screen 03
- [Events](#events) — screens 04, 05
- [Itinerary and routes](#itinerary-and-routes) — screen 05
- [Journal](#journal) — screen 06
- [Photos](#photos) — screens 06, 07-1
- [Memories](#memories) — screen 07
- [Expenses](#expenses) — screen 08
- [Screen-to-endpoint index](#screen-to-endpoint-index)
- [Example data](#example-data)

## Conventions

| Topic | Rule |
|---|---|
| Base path | Every path below is relative to `/api`. The web app calls it through the Vite proxy, so requests are same-origin. |
| Format | Request and response bodies are JSON (`Content-Type: application/json`), except photo upload (`multipart/form-data`) and photo file download (binary). |
| Authentication | Session cookie `jadoo_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production, 30-day lifetime). Every endpoint requires it except `GET /health`, `POST /auth/register`, `POST /auth/login`, and `POST /auth/logout`. |
| IDs | UUID strings. |
| Dates | Calendar dates are `"YYYY-MM-DD"`. Times are local `"HH:mm"` (24-hour). Timestamps are ISO 8601 UTC, for example `"2027-06-13T07:12:00.000Z"`. |
| Money | Integer minor units in the trip currency, in fields ending in `Cents`. `1800` means €18.00. Amounts are never negative. `null` means unknown or not recorded, which is different from `0`. |
| Enums | Lowercase in JSON. See [Enums](#enums). |
| Ownership | A user can only see their own trips and everything inside them. A resource that does not exist and a resource owned by someone else both return `404 NOT_FOUND`. |
| Partial updates | `PATCH` changes only the fields that are sent. Sending `null` clears a nullable field. |
| Empty responses | `204 No Content` has no body. |

### Errors

Every error response has this shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "End date must be later than the start date.",
    "details": { "endDate": ["End date must be later than the start date."] }
  }
}
```

`details` appears only on validation errors. It maps a field path to its messages.

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | A body, query, or path value fails validation. |
| 400 | `ORDER_MISMATCH` | A reorder request does not list exactly the events of that day. |
| 401 | `UNAUTHENTICATED` | The session cookie is missing, invalid, or expired. |
| 401 | `INVALID_CREDENTIALS` | Login email or password is wrong. |
| 404 | `NOT_FOUND` | The resource does not exist or belongs to another user. |
| 409 | `EMAIL_TAKEN` | Registration email is already in use. |
| 409 | `UNPLANNED_EVENT` | The action is only valid for planned events. |
| 413 | `FILE_TOO_LARGE` | An uploaded photo is larger than 10 MB. |
| 413 | `PAYLOAD_TOO_LARGE` | A JSON body is larger than 100 KB. |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | An uploaded file is not JPEG, PNG, or WebP, or the body encoding is not supported. |
| 409 | `ROUTE_CHANGED` | Stops changed during calculation, or a newer route was saved. Retry from the current plan. |
| 422 | `INSUFFICIENT_STOPS` | A route needs at least 2 stops. |
| 422 | `TOO_MANY_STOPS` | A route can have at most 27 stops (Google limit: origin, destination, and 25 intermediates). |
| 422 | `NO_ROUTE` | Google found no route for this travel mode. |
| 502 | `ROUTE_UNAVAILABLE` | The Google Routes request failed. Any cached route is kept. |
| 503 | `ROUTES_NOT_CONFIGURED` | The server has no `GOOGLE_MAPS_SERVER_KEY`. |
| 500 | `INTERNAL_ERROR` | Unexpected server error. |

### Enums

| Name | JSON values | Database values |
|---|---|---|
| `category` | `sightseeing`, `food_drink`, `activities`, `other` | `EventCategory` |
| `origin` | `planned`, `unplanned` | `EventOrigin` |
| `status` (event) | `planned`, `visited`, `skipped` | Derived: `planned` when there is no Visit row, otherwise `VisitStatus` |
| `mode` (route) | `driving`, `walking`, `cycling` | `TravelMode`. Sent to Google as `DRIVE`, `WALK`, `BICYCLE`. |
| `tripStatus` | `upcoming`, `in_progress`, `completed` | Derived from dates |
| `routeStatus` | `insufficient_stops`, `none`, `up_to_date`, `stale` | Derived |

Display labels in the UI: Sightseeing, Food & drink, Activities, Other.

### Derived values

- **Trip status.** Compared with `today`:
  - `upcoming` when `today < startDate`
  - `in_progress` when `startDate <= today <= endDate`
  - `completed` when `today > endDate`
- **`totalDays`** = `endDate − startDate + 1`.
- **`dayNumber`** = `today − startDate + 1` while the trip is in progress. Otherwise it is `null`.
- **`today`.** The server does not know the user's time zone, so endpoints that depend on "today" accept a `today` query parameter, and the web app sends the local date. Without it, the server uses its own UTC date.
- **Route status** for one day and one travel mode:
  - `insufficient_stops`: the day has fewer than 2 stops.
  - `none`: there is no cached route.
  - `stale`: the cached `stopEventIds` differ from the current stop order, or any stop was updated after `computedAt`.
  - `up_to_date`: otherwise.

## Shared objects

### User

```json
{
  "id": "5d7f3c1e-8a52-4c3a-9d0e-2b6f1a9c4e11",
  "name": "Alex Morgan",
  "email": "alex@example.com",
  "createdAt": "2026-11-20T10:00:00.000Z"
}
```

### TripSummary

Returned in trip lists.

```json
{
  "id": "0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b",
  "name": "A Roman holiday",
  "city": "Rome",
  "region": "Lazio",
  "countryCode": "IT",
  "countryName": "Italy",
  "destination": "Rome, Italy",
  "startDate": "2027-06-12",
  "endDate": "2027-06-16",
  "totalDays": 5,
  "status": "in_progress",
  "dayNumber": 2,
  "coverPhotoUrl": "/api/photos/9c1e…/file",
  "customCoverUrl": null
}
```

- `destination` is `"<city>, <countryName>"`.
- `coverPhotoUrl` is the first photo of the earliest visited event, or `null` when the trip has no photos. The web app shows its own placeholder image when it is `null`.
- `customCoverUrl` is the owner-only URL of the uploaded trip cover, or `null`. The web app gives a custom cover priority over the automatic cover.

### Trip

A `TripSummary` plus these fields:

```json
{
  "lat": 41.9028,
  "lng": 12.4964,
  "currency": "EUR",
  "createdAt": "2026-11-20T10:05:00.000Z",
  "updatedAt": "2026-11-20T10:05:00.000Z"
}
```

### Place

```json
{
  "name": "Colosseum",
  "address": "Piazza del Colosseo, 1, 00184 Roma RM, Italy",
  "lat": 41.8902,
  "lng": 12.4922,
  "googlePlaceId": "ChIJrRMgU7ZhLxMRxAOFkC7I8Sg"
}
```

- `name` and `googlePlaceId` are `null` for a pin the user dropped on the map ("Choose the location yourself").
- A manual pin still needs coordinates and a nonempty address description. A
  coordinate description is valid; reverse geocoding is not required.
- `Event.name` is the user's label and stays separate from `Place.name`.

### Event

Returned in event lists.

```json
{
  "id": "e1c0…",
  "tripId": "0f9a…",
  "origin": "planned",
  "name": "Colosseum",
  "category": "sightseeing",
  "place": { "…": "Place" },
  "planningNote": "Book the morning entry. Bring water.",
  "estimatedCostCents": 1800,
  "plannedDate": "2027-06-13",
  "sortOrder": 0,
  "status": "visited",
  "visit": {
    "status": "visited",
    "visitDate": "2027-06-13",
    "visitTime": "09:00",
    "actualCostCents": 1800,
    "reflection": "Even better than I imagined. The morning light through the arches was worth the early start."
  },
  "photoCount": 1,
  "createdAt": "…",
  "updatedAt": "…"
}
```

- `plannedDate` is `null` for unscheduled planned events and for unplanned events.
- `visit` is `null` while `status` is `planned`.

### EventDetail

An `Event` whose `visit` also includes `expenseItems`, plus a `photos` array.

```json
{
  "…": "Event fields",
  "visit": {
    "status": "visited",
    "visitDate": "2027-06-13",
    "visitTime": "09:00",
    "actualCostCents": 1800,
    "reflection": "…",
    "expenseItems": [
      { "id": "…", "label": "Admission", "quantity": 1, "unitAmountCents": 1800, "totalCents": 1800 }
    ]
  },
  "photos": [ { "…": "PhotoMeta" } ]
}
```

### PhotoMeta

```json
{
  "id": "9c1e…",
  "eventId": "e1c0…",
  "url": "/api/photos/9c1e…/file",
  "mimeType": "image/jpeg",
  "byteSize": 482113,
  "caption": "Morning at the arena",
  "sortOrder": 0,
  "createdAt": "…"
}
```

### Route

```json
{
  "mode": "driving",
  "distanceMeters": 7400,
  "durationSeconds": 1860,
  "encodedPolyline": "ozp~Fq`pkA…",
  "stopEventIds": ["e1c0…", "a77b…", "4d2e…", "c9f1…"],
  "computedAt": "2027-06-13T07:12:00.000Z"
}
```

- `durationSeconds` is travel time only. It does not include time spent at stops.

## Authentication

### `POST /auth/register`

Creates an account, starts a session, and sets the cookie. Screen 02.

| Field | Rules |
|---|---|
| `name` | string, 1–100 characters after trimming |
| `email` | valid email; stored trimmed and lowercased |
| `password` | 8–128 characters, at least one digit |

Response `201`:

```json
{ "user": { "…": "User" } }
```

Errors: `400 VALIDATION_ERROR`, `409 EMAIL_TAKEN`.

### `POST /auth/login`

Screen 01. Body: `{ "email": "alex@example.com", "password": "…" }`.

Response `200 { "user": User }`. The server also sets the cookie.

Errors: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`. The same error is returned for an unknown email and for a wrong password.

### `POST /auth/logout`

Deletes the current session, if there is one, and clears the cookie. Response `204`. It succeeds even when the user is not logged in.

### `GET /auth/me`

Returns the logged-in user, for restoring state when the app loads.

Response `200 { "user": User }`. Error: `401 UNAUTHENTICATED`.

## Trips

### `GET /trips`

The My trips dashboard (screen 03).

| Query | Values | Default |
|---|---|---|
| `filter` | `all`, `upcoming`, `past` | `all` |
| `today` | `YYYY-MM-DD` | server UTC date |

- `upcoming` returns trips whose status is `upcoming`.
- `past` returns trips whose status is `completed`.
- In-progress trips appear only under `all`.

Sort order:
1. In-progress trips.
2. Upcoming trips, by `startDate`, earliest first.
3. Completed trips, by `endDate`, latest first.

Response `200`:

```json
{
  "trips": [ { "…": "TripSummary" } ],
  "counts": { "all": 3, "upcoming": 1, "past": 1 },
  "current": { "…": "TripSummary" }
}
```

- `counts` always covers every trip, whatever the filter.
- `current` is the in-progress trip with the earliest `startDate`, or `null`. It drives the "Happening now" card.

### `POST /trips`

Screen 03 "Create a trip".

| Field | Rules |
|---|---|
| `name` | string, 1–100 characters |
| `city` | string, 1–200 characters |
| `region` | string or `null` |
| `countryCode` | ISO 3166-1 alpha-2, uppercase |
| `countryName` | string, 1–200 characters |
| `lat`, `lng` | optional numbers, valid coordinates |
| `startDate` | date |
| `endDate` | date, later than `startDate` |
| `currency` | optional ISO 4217 code, default `EUR` |
| `cover` | optional `{ mimeType, data }`, with base64-encoded JPEG, PNG, or WebP bytes up to 5 MB |

The rule that the start date must be today or later is checked in the UI only, because the server does not know the user's time zone.

Response `201 { "trip": Trip }`. Error: `400 VALIDATION_ERROR`.

### `GET /trips/:tripId`

Response `200 { "trip": Trip }`. Use the optional `today` query parameter so that `status` and `dayNumber` are correct.

### `PATCH /trips/:tripId`

Edit the trip, including "Edit travel dates". Accepts any subset of the `POST /trips` fields except `currency`. The resulting date range must still be valid.

Send a new `cover` object to replace the current custom cover, or `cover: null` to remove it. Omit `cover` to keep the existing choice.

Like the trip GET, this endpoint accepts optional `?today=YYYY-MM-DD` for the
returned trip status. Nullable `region`, `lat` and `lng` can be cleared with null.

When the date range changes:
- Extending the trip keeps every event on its date.
- Planned events whose `plannedDate` falls outside the new range become unscheduled. They are added to the end of the unscheduled list.
- Cached routes for dates outside the new range are deleted.
- Visit records keep their `visitDate`.

Response `200`:

```json
{ "trip": { "…": "Trip" }, "movedToUnscheduled": 2 }
```

### `DELETE /trips/:tripId`

Deletes the trip and everything in it (events, visits, expense items, photos, routes, and its cover). Response `204`.

### `GET /trips/:tripId/cover`

Returns the uploaded cover bytes to the trip owner. Returns `404` when the trip is unavailable to that account or has no uploaded cover.

## Events

Planning writes serialize on the parent Trip row inside a transaction. Event
creation, editing, deletion, reordering, travel-date updates, and route snapshots
share this lock, so concurrent requests preserve list order and date boundaries.
Planned and unplanned origins stay separate: only `origin=planned` with a null
`plannedDate` belongs to the unscheduled planning list.

An event is a saved place in a trip. Planned events come from Explore (screen 04). Unplanned events come from Journal "Add visit" (see [`POST /trips/:tripId/visits`](#post-tripstripidvisits)).

### `GET /trips/:tripId/events`

| Query | Meaning |
|---|---|
| *(none)* | All events in the trip, for Explore map pins. Sorted by `plannedDate` (nulls last), then `sortOrder`. |
| `date=YYYY-MM-DD` | Planned events on that day, sorted by `sortOrder`. The date must be within the trip. |
| `date=unscheduled` | Planned events without a date ("Places to arrange"), sorted by `sortOrder`. |

Unplanned events are only returned when there is no `date` filter.

Response `200 { "events": [Event] }`.

### `POST /trips/:tripId/events`

Explore "Save event".

| Field | Rules |
|---|---|
| `name` | string, 1–200 characters |
| `category` | enum |
| `place` | `Place`. `address`, `lat`, and `lng` are required. `name` and `googlePlaceId` are optional. |
| `planningNote` | string up to 2000 characters, or `null` |
| `estimatedCostCents` | integer ≥ 0, or `null` for unknown |
| `plannedDate` | a date within the trip, or `null` for unscheduled |

The new event is added to the end of its day, or to the end of the unscheduled list.

Response `201 { "event": Event }`.

### `GET /events/:eventId`

Full event for the event and gallery page (screen 07-1) and the Journal detail panel. Response `200 { "event": EventDetail }`.

### `PATCH /events/:eventId`

Edit the plan, or move an event to another day ("Move this event"). Accepts any subset of the `POST` fields.

Only planned-origin events can be edited here. An unplanned visit returns
`409 UNPLANNED_EVENT` and is edited through Journal. Plan edits preserve the
Visit, expense items and photos. When `place` is provided, send a complete Place
with address and coordinates. Unknown body fields, including Visit fields, are rejected.

If `plannedDate` changes, the event goes to the end of the target day. The remaining events on the old day keep their relative order.

Response `200 { "event": Event }`.

### `DELETE /events/:eventId`

Deletes the event, its visit, its expense items, and its photos. Response `204`.

### `PUT /trips/:tripId/days/:date/order`

Drag-to-reorder in the Itinerary. `:date` is `YYYY-MM-DD` or `unscheduled`.

Body:

```json
{ "eventIds": ["a77b…", "e1c0…", "4d2e…", "c9f1…"] }
```

`eventIds` must contain each event of that day exactly once. Otherwise the request fails with `400 ORDER_MISMATCH`.

Cached routes for the day become `stale` until they are recalculated.

Response `200 { "events": [Event] }`, in the new order.

## Itinerary and routes

Routes support three travel modes: `driving`, `walking`, and `cycling`. Each mode is cached separately for each day.

The current UI offers `driving` only. Walking and cycling remain available in the
API contract and schema for future UI extensions. Stop order is set by the user;
route calculation does not optimize it or add stop durations to driving time.

### `GET /trips/:tripId/days`

Day tabs and per-day summaries ("4 stops · €48 estimated").

| Query | Values | Default |
|---|---|---|
| `mode` | `driving`, `walking`, `cycling` | `driving` |

Response `200`:

```json
{
  "mode": "driving",
  "days": [
    { "date": "2027-06-12", "dayNumber": 1, "stopCount": 0, "estimatedTotalCents": 0, "routeStatus": "insufficient_stops" },
    { "date": "2027-06-13", "dayNumber": 2, "stopCount": 4, "estimatedTotalCents": 4800, "routeStatus": "up_to_date" }
  ],
  "unscheduledCount": 0
}
```

- `days` has one entry for every date of the trip.
- `estimatedTotalCents` adds up the known estimates and treats `null` as 0.
- `routeStatus` is for the requested `mode`.

### `GET /trips/:tripId/days/:date/route`

The cached route for one day and one mode. Query: `mode`, default `driving`.

Response `200`:

```json
{
  "mode": "walking",
  "status": "stale",
  "route": { "…": "Route" }
}
```

`route` is `null` when `status` is `none` or `insufficient_stops`. When `status` is `stale`, `route` is the last computed route; the UI shows it with an "Update route" button.

Freshness compares ordered stop IDs and event update timestamps with the cached
route. This conservative rule can mark a route stale after a note edit as well as
a location or ordering change. Loading the page never recalculates the route.

### `POST /trips/:tripId/days/:date/route`

Calculates or recalculates the route through the day's stops in their current order.

Body:

```json
{ "mode": "cycling" }
```

The server calls Google Routes `computeRoutes`:
- The first stop is the origin, the last stop is the destination, and the stops in between are intermediates.
- `travelMode` is `DRIVE`, `WALK`, or `BICYCLE`.
- Driving uses `TRAFFIC_UNAWARE`: average conditions, not live traffic or a future departure estimate.
- The result replaces the cache for that day and mode only after the stop snapshot is checked again. Google is called outside the short database transaction.
- A changed order/location/update timestamp or a newer saved computation causes `409 ROUTE_CHANGED`; the previous cache stays unchanged. `computedAt` is the request snapshot time, so freshness remains conservative.
- GET never calls Google; only explicit POST can compute a route. Unscheduled lists have no route endpoint.

Response `200 { "mode": "cycling", "status": "up_to_date", "route": Route }`.

Errors:
- `409 ROUTE_CHANGED`
- `422 INSUFFICIENT_STOPS`
- `422 TOO_MANY_STOPS`
- `422 NO_ROUTE` (for example, cycling is not available in the area)
- `502 ROUTE_UNAVAILABLE`
- `503 ROUTES_NOT_CONFIGURED`

On any error the previous cached route stays unchanged.

## Journal

A visit records what actually happened. It is stored separately from the plan, so planning information is never overwritten.

### `GET /trips/:tripId/journal`

The "Today's places" list (screen 06). Query: `date=YYYY-MM-DD`, required.

The list has two parts:
1. Planned events whose `plannedDate` is `date`, sorted by `sortOrder`.
2. Other events, including unplanned ones, whose `visit.visitDate` is `date`. These are sorted by `visitTime` (nulls last), then by creation time.

Response `200 { "date": "2027-06-13", "events": [Event] }`.

### `PUT /events/:eventId/visit`

Creates or replaces the visit record. Used by Journal edit, "Visit status", and Save.

| Field | Rules |
|---|---|
| `status` | `visited` or `skipped` |
| `visitDate` | date. Optional if the event has a `plannedDate`, which is then used as the default. |
| `visitTime` | `HH:mm` or `null` |
| `actualCostCents` | integer ≥ 0, or `null` for not recorded |
| `expenseItems` | optional array of `{ label, quantity ≥ 1, unitAmountCents ≥ 0 }` and replaces any existing items. Up to 50 items. |
| `reflection` | string up to 5000 characters, or `null` |

Rules:
- `skipped` always stores `actualCostCents = 0` and no expense items, whatever is sent. A reason such as "The weather is not good" goes in `reflection`.
- If `expenseItems` is not empty and `actualCostCents` is omitted or `null`, the server sets `actualCostCents` to the sum of `quantity × unitAmountCents`.
- If both are sent, they must match. Otherwise the request fails with `400 VALIDATION_ERROR`.
- An unplanned event cannot be `skipped`. That request also fails with `400 VALIDATION_ERROR`.

Response `200 { "event": EventDetail }`.

### `DELETE /events/:eventId/visit`

Resets a planned event to `planned` and removes its visit and expense items. Photos stay attached to the event.

Response `200 { "event": EventDetail }`. Error: `409 UNPLANNED_EVENT`, because an unplanned event only exists as a visit; delete the event instead.

### `POST /trips/:tripId/visits`

Journal "Add visit" for a place that was not planned. Creates an event with `origin = unplanned` and `plannedDate = null`, plus a `visited` visit, in one transaction.

| Field | Rules |
|---|---|
| `name`, `category`, `place` | as in `POST /trips/:tripId/events` |
| `estimatedCostCents` | optional, as in `POST /trips/:tripId/events` |
| `visitDate` | date, required |
| `visitTime`, `actualCostCents`, `expenseItems`, `reflection` | as in `PUT /events/:eventId/visit` |

Response `201 { "event": EventDetail }`.

## Photos

Photo files are stored in PostgreSQL. Only the owner can read them.

### `POST /events/:eventId/photos`

`multipart/form-data` with one or more files in the field `photos`.

Limits:
- Up to 10 files per request.
- Up to 10 MB per file.
- Types: `image/jpeg`, `image/png`, `image/webp`. HEIC is rejected because most browsers cannot display it. The upload input should set `accept="image/jpeg,image/png,image/webp"`, so iOS Safari converts HEIC photos to JPEG before uploading.

New photos are added after the event's existing photos, in upload order.

Response `201 { "photos": [PhotoMeta] }`.

Errors: `400 VALIDATION_ERROR` (no files, or more than 10), `413 FILE_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`. If any file is rejected, no file is saved.

### `GET /photos/:photoId/file`

Returns the image bytes with the stored `Content-Type` and `Cache-Control: private, max-age=3600`. The request is same-origin, so `<img src={photo.url}>` sends the session cookie automatically.

### `PATCH /photos/:photoId`

Body: `{ "caption": "Morning at the arena", "sortOrder": 0 }`. Both fields are optional. `caption` can be up to 200 characters, or `null`.

Photos are shown sorted by `sortOrder`, then `createdAt`.

Response `200 { "photo": PhotoMeta }`.

### `DELETE /photos/:photoId`

Response `204`.

## Memories

### `GET /trips/:tripId/memories`

Memory board (screen 07). The user can view one day or the whole trip.

| Query | Values | Default |
|---|---|---|
| `date` | `YYYY-MM-DD` or `all` | `all` |

Only events with a `visited` visit are included.

Response `200`:

```json
{
  "scope": "day",
  "date": "2027-06-13",
  "summary": { "visitedCount": 3, "photoCount": 3 },
  "dates": [
    { "date": "2027-06-12", "memoryCount": 0 },
    { "date": "2027-06-13", "memoryCount": 3 }
  ],
  "memories": [
    {
      "eventId": "e1c0…",
      "number": 1,
      "name": "Colosseum",
      "category": "sightseeing",
      "lat": 41.8902,
      "lng": 12.4922,
      "visitDate": "2027-06-13",
      "visitTime": "09:00",
      "reflection": "Even better than I imagined. …",
      "photoCount": 1,
      "coverPhotoUrl": "/api/photos/9c1e…/file"
    }
  ]
}
```

- `scope` is `"trip"` when `date=all`, and `date` is then `null`.
- `dates` drives the date picker. It lists every trip date, plus any other date that has a visit. A picker entry for the whole trip is added by the UI.
- `number` is the marker label:
  - For one day, it is the event's position in that day's journal list, so it matches the Journal and Itinerary numbering. Example: Gelato on a whim is `5`.
  - For the whole trip, memories are numbered 1…n by `visitDate`, then `visitTime`.
- `memories` are sorted by `number`.

## Expenses

### `GET /trips/:tripId/expenses`

Expense overview (screen 08). All amounts are in the trip `currency`.

| Query | Values | Default |
|---|---|---|
| `date` | `YYYY-MM-DD` or `all` | `all` |

For one day, the scope is the same set of events as the Journal list for that date.

Response `200`:

```json
{
  "scope": "day",
  "date": "2027-06-13",
  "currency": "EUR",
  "summary": {
    "estimatedTotalCents": 4800,
    "plannedEventCount": 4,
    "recordedTotalCents": 5500,
    "recordedEventCount": 4,
    "eventCount": 5,
    "differenceCents": 700
  },
  "byCategory": [
    { "category": "sightseeing", "estimatedCents": 2300, "recordedCents": 1800, "missingCount": 0 },
    { "category": "food_drink", "estimatedCents": 2500, "recordedCents": 3700, "missingCount": 0 },
    { "category": "activities", "estimatedCents": 0, "recordedCents": null, "missingCount": 1 }
  ],
  "missing": [
    { "eventId": "c9f1…", "name": "Sunset by the Tiber", "plannedDate": "2027-06-13" }
  ],
  "rows": [
    { "eventId": "e1c0…", "name": "Colosseum", "category": "sightseeing", "origin": "planned", "estimatedCents": 1800, "actualCents": 1800, "status": "visited" },
    { "eventId": "a77b…", "name": "Lunch in Trastevere", "category": "food_drink", "origin": "planned", "estimatedCents": 2500, "actualCents": 3200, "status": "visited" },
    { "eventId": "4d2e…", "name": "Pantheon", "category": "sightseeing", "origin": "planned", "estimatedCents": 500, "actualCents": 0, "status": "skipped" },
    { "eventId": "c9f1…", "name": "Sunset by the Tiber", "category": "activities", "origin": "planned", "estimatedCents": 0, "actualCents": null, "status": "planned" },
    { "eventId": "77aa…", "name": "Gelato on a whim", "category": "food_drink", "origin": "unplanned", "estimatedCents": null, "actualCents": 500, "status": "visited" }
  ]
}
```

How the numbers are calculated:
- **`estimatedTotalCents`**: the sum of `estimatedCostCents` over planned events, with `null` counted as 0. Unplanned events are not included. `plannedEventCount` is the number of planned events.
- **`recordedTotalCents`**: the sum of `actualCostCents` over events whose actual cost is recorded. Skipped events count as 0. `recordedEventCount` is the number of those events, and `eventCount` is the number of all events in scope.
- **`differenceCents`** = `recordedTotalCents − estimatedTotalCents`. It can be negative.
- **`missing`**: planned events with no recorded actual cost. These are excluded from the recorded total; they are not counted as €0.
- **`byCategory`**:
  - Lists all four categories, in enum order. The UI can hide empty rows.
  - `recordedCents` is `null` when no event in that category has a recorded cost.
  - `missingCount` is the number of events in that category that are in `missing`.
- **`rows`**: in journal order for one day, or by date and then journal order for the whole trip.
  - `estimatedCents` is `null` for unplanned events, which the UI shows as "— Unplanned".

## Screen-to-endpoint index

| Screen | Endpoints |
|---|---|
| 01 Welcome back | `POST /auth/login` |
| 02 Create account | `POST /auth/register` |
| Navigation bar | `GET /auth/me`, `POST /auth/logout` |
| 03 Your trips | `GET /trips`, `POST /trips` |
| Trip header ("Edit travel dates") | `GET /trips/:tripId`, `PATCH /trips/:tripId` |
| 04 Explore | `GET /trips/:tripId/events`, `POST /trips/:tripId/events`, `PATCH /events/:eventId`, `DELETE /events/:eventId` |
| 05 Itinerary | `GET /trips/:tripId/days`, `GET /trips/:tripId/events?date=`, `PUT /trips/:tripId/days/:date/order`, `GET/POST /trips/:tripId/days/:date/route`, `PATCH /events/:eventId` (move a day) |
| 06 Journal | `GET /trips/:tripId/journal`, `GET /events/:eventId`, `PUT/DELETE /events/:eventId/visit`, `POST /trips/:tripId/visits`, `POST /events/:eventId/photos` |
| 07 Memories | `GET /trips/:tripId/memories` |
| 07-1 Event and gallery | `GET /events/:eventId`, `GET /photos/:photoId/file`, `PATCH/DELETE /photos/:photoId` |
| 08 Expenses | `GET /trips/:tripId/expenses` |
| Health check | `GET /health` → `{ "status": "ok" }` |

## Example data

These records match the Figma prototype. All costs are in EUR cents.

- **User:** Alex Morgan, `alex@example.com`.
- **Trip:** "A Roman holiday", Rome, Lazio, IT, 2027-06-12 to 2027-06-16.

Events on 2027-06-13:

| # | Event | Origin | Category | Estimate | Visit | Actual |
|---|---|---|---|---|---|---|
| 1 | Colosseum | planned | sightseeing | 1800 | visited, 09:00 | 1800 (Admission 1 × 1800) |
| 2 | Lunch in Trastevere | planned | food_drink | 2500 | visited | 3200 |
| 3 | Pantheon | planned | sightseeing | 500 | skipped | 0 |
| 4 | Sunset by the Tiber | planned | activities | 0 | — (planned) | not recorded |
| 5 | Gelato on a whim | unplanned | food_drink | — | visited | 500 |

With these records, `GET /trips/:tripId/expenses?date=2027-06-13` returns the response shown in [Expenses](#expenses), which matches screen 08: €48 estimated, €55 recorded, +€7.

The Figma screens give two different estimates for the Colosseum: €18 in the expense table, but €20 on the Journal and event pages. This example uses €18 so that the screen 08 totals add up.
