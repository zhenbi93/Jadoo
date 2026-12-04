import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { todayUtc } from '../lib/dates.js';
import { dateInput, dayInput, eventInput, eventPatchInput, modeInput, tripPatchInput } from '../lib/planning.js';
import { toTrip } from '../lib/serialize.js';
import { currentUser, requireAuth } from '../middleware/requireAuth.js';
import { createEvent, deleteEvent, getDays, listEvents, reorderEvents, updateEvent, updateTrip } from '../services/planner.js';

import { calculateDayRoute, readDayRoute } from '../services/dayRoutes.js';
import type { RouteComputer } from '../services/googleRoutes.js';

export function createPlannerRouter(computeRoute: RouteComputer) {
  const plannerRouter = Router();
  plannerRouter.use(requireAuth);

  plannerRouter.get('/trips/:tripId/events', async (request, response) => {
    const { date } = z.object({ date: dayInput.optional() }).parse(request.query);
    response.json({ events: await listEvents(currentUser(request).id, request.params.tripId, date) });
  });

  plannerRouter.post('/trips/:tripId/events', async (request, response) => {
    const input = eventInput.parse(request.body);
    response.status(201).json({ event: await createEvent(currentUser(request).id, request.params.tripId, input) });
  });

  plannerRouter.patch('/events/:eventId', async (request, response) => {
    const input = eventPatchInput.parse(request.body);
    response.json({ event: await updateEvent(currentUser(request).id, request.params.eventId, input) });
  });

  plannerRouter.delete('/events/:eventId', async (request, response) => {
    await deleteEvent(currentUser(request).id, request.params.eventId);
    response.status(204).end();
  });

  plannerRouter.put('/trips/:tripId/days/:date/order', async (request, response) => {
    const date = dayInput.parse(request.params.date);
    const { eventIds } = z.object({ eventIds: z.array(z.uuid()) }).strict().parse(request.body);
    response.json({ events: await reorderEvents(currentUser(request).id, request.params.tripId, date, eventIds) });
  });

  plannerRouter.get('/trips/:tripId/days', async (request, response) => {
    const { mode } = z.object({ mode: modeInput }).parse(request.query);
    response.json(await getDays(currentUser(request).id, request.params.tripId, mode));
  });

  plannerRouter.patch('/trips/:tripId', async (request, response) => {
    const input = tripPatchInput.parse(request.body);
    const { today = todayUtc() } = z.object({ today: dateInput.optional() }).parse(request.query);
    const { trip, movedToUnscheduled } = await updateTrip(currentUser(request).id, request.params.tripId, input);
    const cover = await prisma.photo.findFirst({
      where: { event: { tripId: trip.id, visit: { status: 'VISITED' } } },
      orderBy: [{ event: { visit: { visitDate: 'asc' } } }, { event: { visit: { visitTime: 'asc' } } }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: { id: true },
    });
    response.json({ trip: toTrip(trip, { today, coverPhotoId: cover?.id ?? null }), movedToUnscheduled });
  });

  plannerRouter.get('/trips/:tripId/days/:date/route', async (request, response) => {
    const date = dateInput.parse(request.params.date);
    const { mode } = z.object({ mode: modeInput }).parse(request.query);
    response.json(await readDayRoute(currentUser(request).id, request.params.tripId, date, mode));
  });
  plannerRouter.post('/trips/:tripId/days/:date/route', async (request, response) => {
    const date = dateInput.parse(request.params.date);
    const { mode } = z.object({ mode: modeInput }).strict().parse(request.body ?? {});
    response.json(await calculateDayRoute(currentUser(request).id, request.params.tripId, date, mode, computeRoute));
  });
  return plannerRouter;
}
