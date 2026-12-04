import type { DayRoute, Event, Trip } from '@prisma/client';
import { z } from 'zod';
import { datesInRange, isDateString, parseDateString, toDateString } from './dates.js';
import { HttpError } from './errors.js';

export const dateInput = z.string().refine(isDateString, 'Use a valid date in YYYY-MM-DD format.');
export const dayInput = z.union([z.literal('unscheduled'), dateInput]);
export const modeInput = z.enum(['driving', 'walking', 'cycling']).default('driving');

export const eventInput = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.enum(['sightseeing', 'food_drink', 'activities', 'other']),
  place: z.object({
    name: z.string().trim().min(1).nullable().optional(),
    googlePlaceId: z.string().trim().min(1).nullable().optional(),
    address: z.string().trim().min(1),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }).strict(),
  planningNote: z.string().trim().max(2000).nullable().optional(),
  estimatedCostCents: z.number().int().min(0).max(2_147_483_647).nullable().optional(),
  plannedDate: dateInput.nullable().optional(),
}).strict();

export const eventPatchInput = eventInput.partial();
export const tripPatchInput = z.object({
  name: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(200),
  region: z.string().trim().nullable(),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  countryName: z.string().trim().min(1).max(200),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  startDate: dateInput,
  endDate: dateInput,
}).partial().strict();

export type EventInput = z.infer<typeof eventInput>;
export type EventPatch = z.infer<typeof eventPatchInput>;
export type TripPatch = z.infer<typeof tripPatchInput>;

export function planningDate(trip: Pick<Trip, 'startDate' | 'endDate'>, value: string | null) {
  if (value === null || value === 'unscheduled') return null;
  const date = parseDateString(value);
  if (!date || date < trip.startDate || date > trip.endDate) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Choose a date within this trip.', {
      plannedDate: ['Choose a date within this trip.'],
    });
  }
  return date;
}

export function requireExactOrder(currentIds: string[], requestedIds: string[]) {
  const ids = new Set(requestedIds);
  if (currentIds.length !== requestedIds.length || ids.size !== requestedIds.length
    || currentIds.some((id) => !ids.has(id))) {
    throw new HttpError(400, 'ORDER_MISMATCH', 'List every event of this day exactly once.');
  }
}

type DayEvent = Pick<Event, 'id' | 'plannedDate' | 'sortOrder' | 'estimatedCostCents' | 'updatedAt'>;
type CachedRoute = Pick<DayRoute, 'date' | 'stopEventIds' | 'computedAt'>;

export function routeStatus(events: DayEvent[], route?: CachedRoute) {
  if (events.length < 2) return 'insufficient_stops';
  if (!route) return 'none';
  if (events.length !== route.stopEventIds.length || events.some((event, index) => (
    event.id !== route.stopEventIds[index] || event.updatedAt > route.computedAt
  ))) return 'stale';
  return 'up_to_date';
}

/** Call with planned events only. Actual visits do not change a day's plan. */
export function buildDays(trip: Pick<Trip, 'startDate' | 'endDate'>, events: DayEvent[], routes: CachedRoute[]) {
  return {
    days: datesInRange(toDateString(trip.startDate), toDateString(trip.endDate)).map((date, index) => {
      const stops = events.filter((event) => event.plannedDate && toDateString(event.plannedDate) === date)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const cached = routes.find((route) => toDateString(route.date) === date);
      return {
        date, dayNumber: index + 1, stopCount: stops.length,
        estimatedTotalCents: stops.reduce((total, event) => total + (event.estimatedCostCents ?? 0), 0),
        routeStatus: routeStatus(stops, cached),
      };
    }),
    unscheduledCount: events.filter((event) => event.plannedDate === null).length,
  };
}
