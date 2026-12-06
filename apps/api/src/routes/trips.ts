import { json, Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db.js';
import { datesInRange, isDateString, toDateString, todayUtc } from '../lib/dates.js';
import { HttpError, notFound } from '../lib/errors.js';
import { getOwnedTrip, isUuid } from '../lib/ownership.js';
import { photoFileUrl, toTrip, toTripSummary } from '../lib/serialize.js';
import { tripCoverMetadata, tripCoverUpload } from '../lib/tripCover.js';
import { loadTripEvents } from '../lib/tripEvents.js';
import { currentUser, requireAuth } from '../middleware/requireAuth.js';
import { buildExpenses } from '../services/expenses.js';
import { buildMemories } from '../services/memories.js';

const dateString = z.string().refine(isDateString, 'Use a valid date in YYYY-MM-DD format.');
const todayQuery = z.object({ today: dateString.optional() });
const listQuery = todayQuery.extend({ filter: z.enum(['all', 'upcoming', 'past']).default('all') });
const scopeQuery = z.object({ date: z.union([z.literal('all'), dateString]).default('all') });
const tripDate = dateString.refine((date) => !date.startsWith('0000'), 'Use a year from 0001 to 9999.');
const tripFields = z.object({
  name: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(200),
  region: z.string().trim().min(1).nullish(),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  countryName: z.string().trim().min(1).max(200),
  lat: z.number().min(-90).max(90).nullish(),
  lng: z.number().min(-180).max(180).nullish(),
  startDate: tripDate,
  endDate: tripDate,
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  cover: tripCoverUpload.nullish(),
});
// The JPEG, PNG, or WebP bytes are sent as base64 together with the form.
const tripJson = json({ limit: '7mb' });
const invalidDateRange = {
  path: ['endDate'],
  message: 'End date must be later than the start date.',
};
const createTripBody = tripFields.refine(({ startDate, endDate }) => endDate > startDate, invalidDateRange);
const updateTripBody = tripFields.omit({ currency: true }).partial();

const coverPhotoOrder = [
  { event: { visit: { visitDate: 'asc' } } },
  { event: { visit: { visitTime: 'asc' } } },
  { sortOrder: 'asc' },
  { createdAt: 'asc' },
  { id: 'asc' },
] satisfies Prisma.PhotoOrderByWithRelationInput[];

async function findCoverPhotoId(tripId: string) {
  const photo = await prisma.photo.findFirst({
    where: { event: { tripId, visit: { status: 'VISITED' } } },
    orderBy: coverPhotoOrder,
    select: { id: true },
  });
  return photo?.id;
}

async function findCoverPhotos(tripIds: string[]) {
  const covers = new Map<string, string>();
  if (tripIds.length === 0) return covers;

  const photos = await prisma.photo.findMany({
    where: { event: { tripId: { in: tripIds }, visit: { status: 'VISITED' } } },
    orderBy: coverPhotoOrder,
    select: { id: true, event: { select: { tripId: true } } },
  });
  for (const { id, event: { tripId } } of photos) {
    if (!covers.has(tripId)) covers.set(tripId, photoFileUrl(id));
  }
  return covers;
}

export const tripsRouter = Router();

tripsRouter.get('/trips', requireAuth, async (request, response) => {
  const { filter, today = todayUtc() } = listQuery.parse(request.query);
  const records = await prisma.trip.findMany({
    where: { userId: currentUser(request).id },
    orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
    include: tripCoverMetadata,
  });
  const summaries = records.map((trip) => toTripSummary(trip, { today }));
  const inProgress = summaries.filter(({ status }) => status === 'in_progress');
  const upcoming = summaries.filter(({ status }) => status === 'upcoming');
  const past = summaries.filter(({ status }) => status === 'completed')
    .sort((a, b) => b.endDate.localeCompare(a.endDate));
  const trips = { all: [...inProgress, ...upcoming, ...past], upcoming, past }[filter];
  const current = inProgress[0] ?? null;
  const coverTripIds = new Set(trips.map(({ id }) => id));
  if (current) coverTripIds.add(current.id);
  const covers = await findCoverPhotos([...coverTripIds]);
  const withCover = (trip: typeof summaries[number]) => ({ ...trip, coverPhotoUrl: covers.get(trip.id) ?? null });

  response.json({
    trips: trips.map(withCover),
    counts: { all: summaries.length, upcoming: upcoming.length, past: past.length },
    current: current && withCover(current),
  });
});

tripsRouter.post('/trips', requireAuth, tripJson, async (request, response) => {
  const { startDate, endDate, cover, ...fields } = createTripBody.parse(request.body);
  const trip = await prisma.trip.create({
    data: {
      ...fields,
      userId: currentUser(request).id,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      ...(cover && { cover: { create: cover } }),
    },
    include: tripCoverMetadata,
  });
  response.status(201).location(`/api/trips/${trip.id}`).json({ trip: toTrip(trip, { today: todayUtc() }) });
});

tripsRouter.get('/trips/:tripId', requireAuth, async (request, response) => {
  const { today = todayUtc() } = todayQuery.parse(request.query);
  const trip = await getOwnedTrip(currentUser(request).id, request.params.tripId);
  response.json({ trip: toTrip(trip, { today, coverPhotoId: await findCoverPhotoId(trip.id) }) });
});

tripsRouter.get('/trips/:tripId/cover', requireAuth, async (request, response) => {
  const tripId = request.params.tripId;
  if (!isUuid(tripId)) throw notFound('Cover photo not found.');
  const cover = await prisma.tripCover.findFirst({
    where: { tripId, trip: { userId: currentUser(request).id } },
    select: { data: true, mimeType: true },
  });
  if (!cover) throw notFound('Cover photo not found.');
  response.set({
    'Content-Type': cover.mimeType,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.send(Buffer.from(cover.data));
});

tripsRouter.patch('/trips/:tripId', requireAuth, tripJson, async (request, response) => {
  const changes = updateTripBody.parse(request.body);
  const { today = todayUtc() } = todayQuery.parse(request.query);
  let result;
  try {
    result = await prisma.$transaction(async (tx) => {
      const original = await getOwnedTrip(currentUser(request).id, request.params.tripId, tx);
      const oldStart = toDateString(original.startDate);
      const oldEnd = toDateString(original.endDate);
      const { startDate = oldStart, endDate = oldEnd, cover, ...fields } = changes;
      if (endDate <= startDate) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Some values are not valid.', {
          endDate: [invalidDateRange.message],
        });
      }

      const destinationChanged = (fields.city !== undefined && fields.city !== original.city)
        || (fields.region !== undefined && fields.region !== original.region)
        || (fields.countryCode !== undefined && fields.countryCode !== original.countryCode);
      if (cover === null) await tx.tripCover.deleteMany({ where: { tripId: original.id } });
      const trip = await tx.trip.update({
        where: { id: original.id },
        data: {
          ...(destinationChanged && { lat: null, lng: null }),
          ...fields,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          ...(cover && { cover: { upsert: { create: cover, update: cover } } }),
        },
        include: tripCoverMetadata,
      });
      if (startDate === oldStart && endDate === oldEnd) return { trip, movedToUnscheduled: 0 };

      const outsideRange = [{ lt: trip.startDate }, { gt: trip.endDate }];
      const planned = await tx.event.findMany({
        where: {
          tripId: trip.id,
          origin: 'PLANNED',
          OR: outsideRange.map((plannedDate) => ({ plannedDate })),
        },
        orderBy: [{ plannedDate: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
        select: { id: true },
      });
      if (planned.length) {
        const { _max } = await tx.event.aggregate({
          where: { tripId: trip.id, origin: 'PLANNED', plannedDate: null },
          _max: { sortOrder: true },
        });
        let sortOrder = (_max.sortOrder ?? -1) + 1;
        for (const { id } of planned) {
          await tx.event.update({ where: { id }, data: { plannedDate: null, sortOrder: sortOrder++ } });
        }
      }
      await tx.dayRoute.deleteMany({
        where: {
          tripId: trip.id,
          OR: outsideRange.map((date) => ({ date })),
        },
      });
      return { trip, movedToUnscheduled: planned.length };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      throw new HttpError(409, 'CONFLICT', 'This trip changed while you were saving. Please try again.');
    }
    throw error;
  }
  const { trip, movedToUnscheduled } = result;
  response.json({
    trip: toTrip(trip, { today, coverPhotoId: await findCoverPhotoId(trip.id) }),
    movedToUnscheduled,
  });
});

tripsRouter.delete('/trips/:tripId', requireAuth, async (request, response) => {
  const tripId = request.params.tripId;
  if (!isUuid(tripId)) throw notFound('Trip not found.');
  const { count } = await prisma.trip.deleteMany({ where: { id: tripId, userId: currentUser(request).id } });
  if (!count) throw notFound('Trip not found.');
  response.status(204).end();
});

tripsRouter.get('/trips/:tripId/memories', requireAuth, async (request, response) => {
  const { date } = scopeQuery.parse(request.query);
  const trip = await getOwnedTrip(currentUser(request).id, request.params.tripId);
  const tripDays = datesInRange(toDateString(trip.startDate), toDateString(trip.endDate));
  response.json(buildMemories(await loadTripEvents(trip.id), tripDays, date));
});

tripsRouter.get('/trips/:tripId/expenses', requireAuth, async (request, response) => {
  const { date } = scopeQuery.parse(request.query);
  const trip = await getOwnedTrip(currentUser(request).id, request.params.tripId);
  response.json(buildExpenses(await loadTripEvents(trip.id), date, trip.currency));
});
