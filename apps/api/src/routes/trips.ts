import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { datesInRange, isDateString, toDateString, todayUtc } from '../lib/dates.js';
import { getOwnedTrip } from '../lib/ownership.js';
import { toTrip } from '../lib/serialize.js';
import { loadTripEvents } from '../lib/tripEvents.js';
import { currentUser, requireAuth } from '../middleware/requireAuth.js';
import { buildExpenses } from '../services/expenses.js';
import { buildMemories } from '../services/memories.js';

const dateString = z.string().refine(isDateString, 'Use a valid date in YYYY-MM-DD format.');
const todayQuery = z.object({ today: dateString.optional() });
const scopeQuery = z.object({ date: z.union([z.literal('all'), dateString]).default('all') });

/** The first photo of the earliest visited event, used as the trip cover. */
async function findCoverPhotoId(tripId: string) {
  const photo = await prisma.photo.findFirst({
    where: { event: { tripId, visit: { status: 'VISITED' } } },
    orderBy: [
      { event: { visit: { visitDate: 'asc' } } },
      { event: { visit: { visitTime: 'asc' } } },
      { sortOrder: 'asc' },
      { createdAt: 'asc' },
    ],
    select: { id: true },
  });
  return photo?.id ?? null;
}

export const tripsRouter = Router();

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
