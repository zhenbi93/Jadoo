// URL builders for every page. Use these instead of writing URL strings in components.
// The URL structure is documented in docs/routes.md.

export const tripTabs = [
  { id: 'explore', label: 'Explore' },
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'journal', label: 'Journal' },
  { id: 'memories', label: 'Memories' },
  { id: 'expenses', label: 'Expenses' },
];

const segment = (value) => encodeURIComponent(value);

// Adds query parameters, skipping empty values so default views keep clean URLs.
function withQuery(path, query = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

const tripPath = (tripId) => `/trips/${segment(tripId)}`;

export const paths = {
  home: () => '/',
  login: () => '/login',
  register: () => '/register',
  status: () => '/status',

  /** @param {{ filter?: 'all' | 'upcoming' | 'past' }} [options] */
  trips: ({ filter } = {}) => withQuery('/trips', { filter: filter === 'all' ? undefined : filter }),
  newTrip: () => '/trips/new',

  /** Opens a trip on its default tab. */
  trip: (tripId) => tripPath(tripId),
  /** @param {'explore' | 'itinerary' | 'journal' | 'memories' | 'expenses'} tab */
  tripTab: (tripId, tab) => `${tripPath(tripId)}/${tab}`,

  /** @param {{ event?: string }} [options] Selected map pin. */
  explore: (tripId, { event } = {}) => withQuery(`${tripPath(tripId)}/explore`, { event }),

  /**
   * @param {string} [date] "YYYY-MM-DD" or "unscheduled". Omit to let the page pick a day.
   * @param {{ mode?: 'driving' | 'walking' | 'cycling' }} [options] Driving is the default.
   */
  itinerary: (tripId, date, { mode } = {}) => withQuery(
    date ? `${tripPath(tripId)}/itinerary/${segment(date)}` : `${tripPath(tripId)}/itinerary`,
    { mode: mode === 'driving' ? undefined : mode },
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
