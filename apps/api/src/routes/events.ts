import { Router } from 'express';
import { getOwnedEventDetail } from '../lib/ownership.js';
import { toEventDetail } from '../lib/serialize.js';
import { currentUser, requireAuth } from '../middleware/requireAuth.js';

export const eventsRouter = Router();

eventsRouter.get('/events/:eventId', requireAuth, async (request, response) => {
  const event = await getOwnedEventDetail(currentUser(request).id, request.params.eventId);
  response.json({ event: toEventDetail(event) });
});
