import type { DayRoute, Prisma, TravelMode } from '@prisma/client';
import { HttpError } from '../lib/errors.js';
import { planningDate, routeStatus } from '../lib/planning.js';
import { writeTrip } from './planner.js';
import type { RouteComputer, RouteMode, Stop } from './googleRoutes.js';

async function stopsFor(tx: Prisma.TransactionClient, tripId: string, date: Date) {
  return tx.event.findMany({ where: { tripId, origin: 'PLANNED', plannedDate: date },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, lat: true, lng: true, sortOrder: true, updatedAt: true, plannedDate: true, estimatedCostCents: true } });
}
function serialize(route: DayRoute, mode: RouteMode) {
  return { mode, distanceMeters: route.distanceMeters, durationSeconds: route.durationSeconds,
    encodedPolyline: route.encodedPolyline, stopEventIds: route.stopEventIds, computedAt: route.computedAt.toISOString() };
}
export const stopSnapshot = (stops: Stop[]) => JSON.stringify(stops.map(stop => [stop.id, stop.lat, stop.lng, stop.sortOrder, stop.updatedAt.toISOString()]));

export function readDayRoute(userId: string, tripId: string, dateString: string, mode: RouteMode) {
  return writeTrip(userId, tripId, async (tx, trip) => {
    const date = planningDate(trip, dateString)!;
    const stops = await stopsFor(tx, tripId, date);
    const cached = await tx.dayRoute.findUnique({ where: { tripId_date_travelMode: { tripId, date, travelMode: mode.toUpperCase() as TravelMode } } });
    const status = routeStatus(stops, cached ?? undefined);
    return { mode, status, route: cached && status !== 'insufficient_stops' ? serialize(cached, mode) : null };
  });
}

export async function calculateDayRoute(userId: string, tripId: string, dateString: string, mode: RouteMode, compute: RouteComputer) {
  const snapshot = await writeTrip(userId, tripId, async (tx, trip) => {
    const date = planningDate(trip, dateString)!;
    const stops = await stopsFor(tx, tripId, date);
    if (stops.length < 2) throw new HttpError(422, 'INSUFFICIENT_STOPS', 'At least two scheduled stops are needed for a route.');
    if (stops.length > 27) throw new HttpError(422, 'TOO_MANY_STOPS', 'A route supports at most 27 stops. Move some stops to another day.');
    return { date, stops, startedAt: new Date() };
  });
  // Do not hold a database lock during the network call.
  const result = await compute(snapshot.stops, mode);
  return writeTrip(userId, tripId, async (tx, trip) => {
    planningDate(trip, dateString);
    const current = await stopsFor(tx, tripId, snapshot.date);
    const where = { tripId_date_travelMode: { tripId, date: snapshot.date, travelMode: mode.toUpperCase() as TravelMode } };
    const cached = await tx.dayRoute.findUnique({ where });
    if (stopSnapshot(current) !== stopSnapshot(snapshot.stops) || (cached && cached.computedAt >= snapshot.startedAt)) {
      throw new HttpError(409, 'ROUTE_CHANGED', 'The plan changed or a newer route was saved while calculating. Please update the route again.');
    }
    const data = { ...result, stopEventIds: snapshot.stops.map(stop => stop.id), computedAt: snapshot.startedAt };
    const saved = await tx.dayRoute.upsert({ where, create: { tripId, date: snapshot.date, travelMode: mode.toUpperCase() as TravelMode, ...data }, update: data });
    return { mode, status: 'up_to_date', route: serialize(saved, mode) };
  });
}
