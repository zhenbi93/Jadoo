import { journalOrder } from '../lib/journalOrder.js';
import type { TripEventRecord } from '../lib/tripEvents.js';

export const CATEGORIES = ['sightseeing', 'food_drink', 'activities', 'other'] as const;

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Events in scope, in journal order. For the whole trip: date by date, then events with no date. */
function eventsInScope(events: TripEventRecord[], date: string) {
  if (date !== 'all') return journalOrder(events, date);

  const days = new Set<string>();
  for (const event of events) {
    if (event.plannedDate) days.add(event.plannedDate);
    if (event.visit) days.add(event.visit.visitDate);
  }

  const ordered: TripEventRecord[] = [];
  const seen = new Set<string>();
  for (const day of [...days].sort()) {
    for (const event of journalOrder(events, day)) {
      if (!seen.has(event.id)) {
        seen.add(event.id);
        ordered.push(event);
      }
    }
  }
  const undated = events
    .filter((event) => !seen.has(event.id))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.getTime() - b.createdAt.getTime());
  return [...ordered, ...undated];
}

/**
 * Builds the GET /trips/:tripId/expenses response (docs/api.md, Expenses).
 * A missing actual cost is never counted as 0: only recorded costs are added up.
 * @param date "all" for the whole trip, or a "YYYY-MM-DD" date.
 */
export function buildExpenses(events: TripEventRecord[], date: string, currency: string) {
  const scoped = eventsInScope(events, date);

  const rows = scoped.map((event) => ({
    eventId: event.id,
    name: event.name,
    category: event.category,
    origin: event.origin,
    estimatedCents: event.origin === 'unplanned' ? null : event.estimatedCostCents,
    actualCents: event.visit?.actualCostCents ?? null,
    status: event.visit?.status ?? 'planned',
  }));

  const planned = rows.filter((row) => row.origin === 'planned');
  const recorded = rows.filter((row) => row.actualCents !== null);
  const missingEvents = scoped.filter((event) => event.origin === 'planned' && event.visit?.actualCostCents == null);
  const estimatedTotalCents = sum(planned.map((row) => row.estimatedCents ?? 0));
  const recordedTotalCents = sum(recorded.map((row) => row.actualCents!));

  const byCategory = CATEGORIES.map((category) => {
    const recordedInCategory = recorded.filter((row) => row.category === category);
    return {
      category,
      estimatedCents: sum(planned.filter((row) => row.category === category).map((row) => row.estimatedCents ?? 0)),
      recordedCents: recordedInCategory.length ? sum(recordedInCategory.map((row) => row.actualCents!)) : null,
      missingCount: missingEvents.filter((event) => event.category === category).length,
    };
  });

  return {
    scope: date === 'all' ? 'trip' : 'day',
    date: date === 'all' ? null : date,
    currency,
    summary: {
      estimatedTotalCents,
      plannedEventCount: planned.length,
      recordedTotalCents,
      recordedEventCount: recorded.length,
      eventCount: rows.length,
      differenceCents: recordedTotalCents - estimatedTotalCents,
    },
    byCategory,
    missing: missingEvents.map((event) => ({ eventId: event.id, name: event.name, plannedDate: event.plannedDate })),
    rows,
  };
}
