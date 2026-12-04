import type { EventCategory, Prisma, TravelMode, Trip } from '@prisma/client';
import { prisma } from '../db.js';
import { parseDateString } from '../lib/dates.js';
import { HttpError, notFound } from '../lib/errors.js';
import { getOwnedTrip, isUuid } from '../lib/ownership.js';
import { buildDays, planningDate, requireExactOrder, type EventInput, type EventPatch, type TripPatch } from '../lib/planning.js';
import { toEvent } from '../lib/serialize.js';

const includeEvent = { visit: true, _count: { select: { photos: true } } } satisfies Prisma.EventInclude;
type EventRecord = Prisma.EventGetPayload<{ include: typeof includeEvent }>;
const serialize = (event: EventRecord) => toEvent(event, event._count.photos);
const eventOrder = [{ plannedDate: { sort: 'asc', nulls: 'last' } }, { sortOrder: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }] satisfies Prisma.EventOrderByWithRelationInput[];

/** All planner writes use the same parent-row lock, including date-range edits. */
export async function writeTrip<T>(userId: string, tripId: string, write: (tx: Prisma.TransactionClient, trip: Trip) => Promise<T>) {
  if (!isUuid(tripId)) throw notFound('Trip not found.');
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM trips WHERE id = ${tripId}::uuid AND user_id = ${userId}::uuid FOR UPDATE
    `;
    if (!rows.length) throw notFound('Trip not found.');
    const trip = await tx.trip.findUniqueOrThrow({ where: { id: tripId } });
    return write(tx, trip);
  });
}

async function eventTripId(userId: string, eventId: string) {
  if (!isUuid(eventId)) throw notFound('Event not found.');
  const event = await prisma.event.findFirst({ where: { id: eventId, trip: { userId } }, select: { tripId: true } });
  if (!event) throw notFound('Event not found.');
  return event.tripId;
}

async function nextOrder(tx: Prisma.TransactionClient, tripId: string, plannedDate: Date | null) {
  const result = await tx.event.aggregate({
    where: { tripId, origin: 'PLANNED', plannedDate }, _max: { sortOrder: true },
  });
  return (result._max.sortOrder ?? -1) + 1;
}

function eventData(input: EventPatch): Prisma.EventUpdateInput {
  const { place, category, plannedDate: _date, ...fields } = input;
  return {
    ...fields,
    ...(category !== undefined && { category: category.toUpperCase() as EventCategory }),
    ...(place && {
      placeName: place.name ?? null, googlePlaceId: place.googlePlaceId ?? null,
      address: place.address, lat: place.lat, lng: place.lng,
    }),
  };
}

export async function listEvents(userId: string, tripId: string, date?: string) {
  const trip = await getOwnedTrip(userId, tripId);
  const scope = date === undefined ? {} : { origin: 'PLANNED' as const, plannedDate: planningDate(trip, date) };
  const events = await prisma.event.findMany({ where: { tripId, ...scope }, orderBy: eventOrder, include: includeEvent });
  return events.map(serialize);
}

export function createEvent(userId: string, tripId: string, input: EventInput) {
  return writeTrip(userId, tripId, async (tx, trip) => {
    const plannedDate = planningDate(trip, input.plannedDate ?? null);
    const event = await tx.event.create({
      data: {
        tripId, origin: 'PLANNED', name: input.name, category: input.category.toUpperCase() as EventCategory,
        placeName: input.place.name ?? null, googlePlaceId: input.place.googlePlaceId ?? null,
        address: input.place.address, lat: input.place.lat, lng: input.place.lng,
        planningNote: input.planningNote ?? null, estimatedCostCents: input.estimatedCostCents ?? null,
        plannedDate, sortOrder: await nextOrder(tx, tripId, plannedDate),
      },
      include: includeEvent,
    });
    return serialize(event);
  });
}

export async function updateEvent(userId: string, eventId: string, input: EventPatch) {
  const tripId = await eventTripId(userId, eventId);
  return writeTrip(userId, tripId, async (tx, trip) => {
    const current = await tx.event.findFirst({ where: { id: eventId, tripId } });
    if (!current) throw notFound('Event not found.');
    if (current.origin !== 'PLANNED') throw new HttpError(409, 'UNPLANNED_EVENT', 'Edit this unplanned visit in Journal.');
    const data = eventData(input);
    if (input.plannedDate !== undefined) {
      const target = planningDate(trip, input.plannedDate);
      if (target?.getTime() !== current.plannedDate?.getTime()) {
        data.plannedDate = target;
        data.sortOrder = await nextOrder(tx, tripId, target);
      }
    }
    return serialize(await tx.event.update({ where: { id: eventId }, data, include: includeEvent }));
  });
}

export async function deleteEvent(userId: string, eventId: string) {
  const tripId = await eventTripId(userId, eventId);
  await writeTrip(userId, tripId, async (tx) => {
    const event = await tx.event.findFirst({ where: { id: eventId, tripId }, select: { id: true } });
    if (!event) throw notFound('Event not found.');
    await tx.event.delete({ where: { id: eventId } });
  });
}

export function reorderEvents(userId: string, tripId: string, date: string, ids: string[]) {
  return writeTrip(userId, tripId, async (tx, trip) => {
    const plannedDate = planningDate(trip, date);
    const where = { tripId, origin: 'PLANNED' as const, plannedDate };
    const current = await tx.event.findMany({ where, select: { id: true } });
    requireExactOrder(current.map((event) => event.id), ids);
    // Sequential writes are small and keep the entire reorder inside one transaction.
    for (const [sortOrder, id] of ids.entries()) {
      await tx.event.update({ where: { id }, data: { sortOrder } });
    }
    return (await tx.event.findMany({ where, orderBy: eventOrder, include: includeEvent })).map(serialize);
  });
}

export async function getDays(userId: string, tripId: string, mode: string) {
  const trip = await getOwnedTrip(userId, tripId);
  const [events, routes] = await prisma.$transaction([
    prisma.event.findMany({ where: { tripId, origin: 'PLANNED' }, orderBy: eventOrder }),
    prisma.dayRoute.findMany({ where: { tripId, travelMode: mode.toUpperCase() as TravelMode } }),
  ]);
  return { mode, ...buildDays(trip, events, routes) };
}

export function updateTrip(userId: string, tripId: string, input: TripPatch) {
  return writeTrip(userId, tripId, async (tx, trip) => {
    const startDate = input.startDate ? parseDateString(input.startDate)! : trip.startDate;
    const endDate = input.endDate ? parseDateString(input.endDate)! : trip.endDate;
    if (endDate <= startDate) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'End date must be later than the start date.', {
        endDate: ['End date must be later than the start date.'],
      });
    }
    let movedToUnscheduled = 0;
    if (startDate.getTime() !== trip.startDate.getTime() || endDate.getTime() !== trip.endDate.getTime()) {
      const outside = await tx.event.findMany({
        where: { tripId, origin: 'PLANNED', OR: [{ plannedDate: { lt: startDate } }, { plannedDate: { gt: endDate } }] },
        orderBy: eventOrder, select: { id: true },
      });
      const firstOrder = await nextOrder(tx, tripId, null);
      for (const [index, event] of outside.entries()) {
        await tx.event.update({ where: { id: event.id }, data: { plannedDate: null, sortOrder: firstOrder + index } });
      }
      movedToUnscheduled = outside.length;
      await tx.dayRoute.deleteMany({ where: { tripId, OR: [{ date: { lt: startDate } }, { date: { gt: endDate } }] } });
    }
    const updated = await tx.trip.update({ where: { id: tripId }, data: { ...input, startDate, endDate } });
    return { trip: updated, movedToUnscheduled };
  });
}
