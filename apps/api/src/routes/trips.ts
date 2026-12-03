import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db.js';
import { datesInRange, isDateString, toDateString, todayUtc } from '../lib/dates.js';
import { getOwnedTrip } from '../lib/ownership.js';
import { photoFileUrl, toTrip, toTripSummary } from '../lib/serialize.js';
import { loadTripEvents } from '../lib/tripEvents.js';
import { currentUser, requireAuth } from '../middleware/requireAuth.js';
import { buildExpenses } from '../services/expenses.js';
import { buildMemories } from '../services/memories.js';

const dateString = z.string().refine(isDateString, 'Use a valid date in YYYY-MM-DD format.');
const todayQuery = z.object({ today: dateString.optional() });
const listQuery = todayQuery.extend({ filter: z.enum(['all', 'upcoming', 'past']).default('all') });
const scopeQuery = z.object({ date: z.union([z.literal('all'), dateString]).default('all') });
const tripDate = dateString.refine((date) => !date.startsWith('0000'), 'Use a year from 0001 to 9999.');
const createTripBody = z.object({
  name: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(200),
  region: z.string().trim().min(1).nullish(),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  countryName: z.string().trim().min(1).max(200),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  startDate: tripDate,
  endDate: tripDate,
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
}).refine(({ startDate, endDate }) => endDate > startDate, {
  path: ['endDate'],
  message: 'End date must be later than the start date.',
});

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

tripsRouter.post('/trips', requireAuth, async (request, response) => {
  const { startDate, endDate, ...fields } = createTripBody.parse(request.body);
  const trip = await prisma.trip.create({
    data: {
      ...fields,
      userId: currentUser(request).id,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    },
  });
  response.status(201).location(`/api/trips/${trip.id}`).json({ trip: toTrip(trip, { today: todayUtc() }) });
});

tripsRouter.get('/trips/:tripId', requireAuth, async (request, response) => {
  const { today = todayUtc() } = todayQuery.parse(request.query);
  const trip = await getOwnedTrip(currentUser(request).id, request.params.tripId);
  response.json({ trip: toTrip(trip, { today, coverPhotoId: await findCoverPhotoId(trip.id) }) });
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
