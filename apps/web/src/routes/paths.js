// URL builders for every page. Use these instead of writing URL strings in components.
// The URL structure is documented in docs/routes.md.
import { withQuery } from '../lib/url.js';

export const tripTabs = [
  { id: 'explore', label: 'Explore' },
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'journal', label: 'Journal' },
  { id: 'memories', label: 'Memories' },
  { id: 'expenses', label: 'Expenses' },
];

const segment = (value) => encodeURIComponent(value);

const tripPath = (tripId) => `/trips/${segment(tripId)}`;

/**
 * Returns `value` if it is a path inside this app, otherwise null.
 * Use it before redirecting to a `next` parameter, so a link cannot send users to another site.
 */
export function safeNextPath(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')
    ? value
    : null;
}

export const paths = {
  home: () => '/',
  /** @param {{ next?: string }} [options] Where to go after logging in. */
  login: ({ next } = {}) => withQuery('/login', { next: safeNextPath(next) }),
  /** @param {{ next?: string }} [options] Where to go after creating the account. */
  register: ({ next } = {}) => withQuery('/register', { next: safeNextPath(next) }),
  status: () => '/status',

  /** @param {{ filter?: 'all' | 'upcoming' | 'past' }} [options] */
  trips: ({ filter } = {}) => withQuery('/trips', { filter: filter === 'all' ? undefined : filter }),
  newTrip: () => '/trips/new',
  editTrip: (tripId, { filter } = {}) => withQuery(`${tripPath(tripId)}/edit`, { filter: filter === 'all' ? undefined : filter }),

  /** Opens a trip on its default tab. */
  trip: (tripId) => tripPath(tripId),
  /** @param {'explore' | 'itinerary' | 'journal' | 'memories' | 'expenses'} tab */
  tripTab: (tripId, tab) => `${tripPath(tripId)}/${tab}`,

  /** @param {{ event?: string, date?: string }} [options] Selected event and new-event date context. */
  explore: (tripId, { event, date } = {}) => withQuery(`${tripPath(tripId)}/explore`, { event, date }),

  /**
   * @param {string} [date] "YYYY-MM-DD" or "unscheduled". Omit to let the page pick a day.
   * @param {{ mode?: 'driving' | 'walking' | 'cycling', event?: string }} [options] Driving is the default.
   */
  itinerary: (tripId, date, { mode, event } = {}) => withQuery(
    date ? `${tripPath(tripId)}/itinerary/${segment(date)}` : `${tripPath(tripId)}/itinerary`,
    { mode: mode === 'driving' ? undefined : mode, event },
  ),

  /**
   * @param {string} [date] "YYYY-MM-DD". Omit to let the page pick a day.
   * @param {{ event?: string }} [options] Selected place.
   */
  journal: (tripId, date, { event } = {}) => withQuery(
    date ? `${tripPath(tripId)}/journal/${segment(date)}` : `${tripPath(tripId)}/journal`,
    { event },
  ),

  /** @param {{ date?: string, event?: string }} [options] date is "YYYY-MM-DD" or "all" (default). */
  memories: (tripId, { date, event } = {}) => withQuery(`${tripPath(tripId)}/memories`, {
    date: date === 'all' ? undefined : date,
    event,
  }),

  /** @param {{ date?: string }} [options] "YYYY-MM-DD" or "all" (default). */
  expenses: (tripId, { date } = {}) => withQuery(`${tripPath(tripId)}/expenses`, {
    date: date === 'all' ? undefined : date,
  }),

  /** Event and photo gallery page (Figma 07-1). */
  event: (tripId, eventId) => `${tripPath(tripId)}/events/${segment(eventId)}`,
};
