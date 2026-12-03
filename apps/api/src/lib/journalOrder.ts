type OrderableEvent = {
  id: string;
  plannedDate: string | null;
  sortOrder: number;
  createdAt: Date;
  visit: { visitDate: string; visitTime: string | null } | null;
};

const byCreation = (a: OrderableEvent, b: OrderableEvent) => a.createdAt.getTime() - b.createdAt.getTime();

/** Visit time first (events without a time last), then creation time. */
function byVisitTime(a: OrderableEvent, b: OrderableEvent) {
  const timeA = a.visit?.visitTime ?? null;
  const timeB = b.visit?.visitTime ?? null;
  if (timeA !== timeB) {
    if (timeA === null) return 1;
    if (timeB === null) return -1;
    return timeA < timeB ? -1 : 1;
  }
  return byCreation(a, b);
}

/**
 * The Journal list for one day (docs/api.md, GET /trips/:tripId/journal):
 * events planned for the day in their planned order, then other events visited that day.
 */
export function journalOrder<T extends OrderableEvent>(events: T[], date: string): T[] {
  const planned = events
    .filter((event) => event.plannedDate === date)
    .sort((a, b) => a.sortOrder - b.sortOrder || byCreation(a, b));
  const plannedIds = new Set(planned.map((event) => event.id));
  const visitedOnly = events
    .filter((event) => !plannedIds.has(event.id) && event.visit?.visitDate === date)
    .sort(byVisitTime);
  return [...planned, ...visitedOnly];
}

/** Visit date, then visit time (events without a time last), then creation time. */
export function byVisitDateAndTime(a: OrderableEvent, b: OrderableEvent) {
  const dateA = a.visit?.visitDate ?? '';
  const dateB = b.visit?.visitDate ?? '';
  if (dateA !== dateB) return dateA < dateB ? -1 : 1;
  return byVisitTime(a, b);
}
