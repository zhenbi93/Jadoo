import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { isDateString, toDateString, parseDateString } from '../lib/dates.js';
import { HttpError } from '../lib/errors.js';
import { journalOrder } from '../lib/journalOrder.js';
import { getOwnedEventDetail, getOwnedTrip } from '../lib/ownership.js';
import { toEvent, toEventDetail } from '../lib/serialize.js';
import { currentUser, requireAuth } from '../middleware/requireAuth.js';

const date = z.string().refine(isDateString, 'Use a valid date in YYYY-MM-DD format.');
const cents = z.number().int().min(0).max(2147483647);
const optionalText = (max: number) => z.string().max(max).nullable().optional();
const category = z.enum(['sightseeing', 'food_drink', 'activities', 'other']);
const categoryDb = { sightseeing: 'SIGHTSEEING', food_drink: 'FOOD_DRINK', activities: 'ACTIVITIES', other: 'OTHER' } as const;
const place = z.object({
  name: z.string().nullable().optional(), address: z.string().trim().min(1),
  lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
  googlePlaceId: z.string().nullable().optional(),
});
const eventFields = z.object({ name: z.string().trim().min(1).max(200), category, place });
const visitFields = z.object({
  status: z.enum(['visited', 'skipped']), visitDate: date.optional(),
  visitTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
  actualCostCents: cents.nullable().optional(), reflection: optionalText(5000),
  expenseItems: z.array(z.object({ label: z.string().trim().min(1), quantity: z.number().int().min(1).max(2147483647), unitAmountCents: cents })).max(50).optional(),
});
const addFields = eventFields.extend({
  ...visitFields.omit({ status: true }).shape,
  visitDate: date, estimatedCostCents: cents.nullable().optional(),
});
function invalid(message: string, field: string) {
  return new HttpError(400, 'VALIDATION_ERROR', message, { [field]: [message] });
}
function normalizeVisit(body: z.infer<typeof visitFields>, plannedDate: Date | null, unplanned: boolean) {
  const visitDate = body.visitDate ? parseDateString(body.visitDate)! : plannedDate;
  if (!visitDate) throw invalid('Visit date is required.', 'visitDate');
  if (unplanned && body.status === 'skipped') throw invalid('Unplanned events cannot be skipped.', 'status');
  const skipped = body.status === 'skipped';
  const items = skipped ? [] : (body.expenseItems ?? []);
  const total = items.reduce((sum, item) => sum + item.quantity * item.unitAmountCents, 0);
  if (!Number.isSafeInteger(total) || total > 2147483647) throw invalid('Expense total is too large.', 'expenseItems');
  if (items.length && body.actualCostCents != null && body.actualCostCents !== total) {
    throw invalid('Actual cost must equal the expense item total.', 'actualCostCents');
  }
  const data = {
    status: skipped ? 'SKIPPED' as const : 'VISITED' as const,
    visitDate, visitTime: body.visitTime ?? null,
    actualCostCents: skipped ? 0 : items.length ? total : body.actualCostCents ?? null,
    reflection: body.reflection ?? null,
  };
  return { data, items: items.map((item, sortOrder) => ({ ...item, sortOrder })) };
}
function eventData(body: z.infer<typeof eventFields>) {
  return { name: body.name, category: categoryDb[body.category], placeName: body.place.name ?? null,
    address: body.place.address, lat: body.place.lat, lng: body.place.lng, googlePlaceId: body.place.googlePlaceId ?? null };
}

export const journalRouter = Router();

// Read existing planned events and actual visits from the shared database.
journalRouter.get('/trips/:tripId/journal', requireAuth, async (request, response) => {
  const { date: day } = z.object({ date }).parse(request.query);
  const trip = await getOwnedTrip(currentUser(request).id, request.params.tripId);
  const dayValue = parseDateString(day)!;
  const records = await prisma.event.findMany({
    where: { tripId: trip.id, OR: [{ plannedDate: dayValue }, { visit: { visitDate: dayValue } }] },
    include: { visit: true, _count: { select: { photos: true } } },
  });
  const ordered = journalOrder(records.map(record => ({
    ...toEvent(record, record._count.photos), createdAt: record.createdAt,
  })), day);
  response.json({ date: day, events: ordered.map(record => ({ ...record, createdAt: record.createdAt.toISOString() })) });
});

// Create or replace the visit without changing the original plan.
journalRouter.put('/events/:eventId/visit', requireAuth, async (request, response) => {
  const userId = currentUser(request).id;
  const event = await getOwnedEventDetail(userId, request.params.eventId);
  const { data, items } = normalizeVisit(visitFields.parse(request.body), event.plannedDate, event.origin === 'UNPLANNED');
  await prisma.$transaction(async tx => {
    const visit = await tx.visit.upsert({ where: { eventId: event.id }, create: { eventId: event.id, ...data }, update: data });
    await tx.expenseItem.deleteMany({ where: { visitId: visit.id } });
    if (items.length) await tx.expenseItem.createMany({ data: items.map(item => ({ ...item, visitId: visit.id })) });
  });
  response.json({ event: toEventDetail(await getOwnedEventDetail(userId, event.id)) });
});

// Reset a planned event; its photos and planning information remain.
journalRouter.delete('/events/:eventId/visit', requireAuth, async (request, response) => {
  const userId = currentUser(request).id;
  const event = await getOwnedEventDetail(userId, request.params.eventId);
  if (event.origin === 'UNPLANNED') throw new HttpError(409, 'UNPLANNED_EVENT', 'Delete the unplanned event instead.');
  await prisma.visit.deleteMany({ where: { eventId: event.id } });
  response.json({ event: toEventDetail(await getOwnedEventDetail(userId, event.id)) });
});

// Add Visit: Event and Visit are inserted atomically via a nested create.
journalRouter.post('/trips/:tripId/visits', requireAuth, async (request, response) => {
  const userId = currentUser(request).id;
  const trip = await getOwnedTrip(userId, request.params.tripId);
  const body = addFields.parse(request.body);
  const { data, items } = normalizeVisit({ ...body, status: 'visited' }, null, true);
  const event = await prisma.event.create({ data: {
    tripId: trip.id, origin: 'UNPLANNED', ...eventData(body), plannedDate: null,
    estimatedCostCents: body.estimatedCostCents ?? null, sortOrder: 0,
    visit: { create: { ...data, expenseItems: { create: items } } },
  } });
  response.status(201).json({ event: toEventDetail(await getOwnedEventDetail(userId, event.id)) });
});

// Journal-only endpoint: leave general Event PATCH/DELETE to the Explore team.
// An unplanned event's metadata and visit can be edited together in one transaction.
journalRouter.patch('/events/:eventId/unplanned-visit', requireAuth, async (request, response) => {
  const userId = currentUser(request).id;
  const event = await getOwnedEventDetail(userId, request.params.eventId);
  if (event.origin !== 'UNPLANNED') throw invalid('Only unplanned events can be edited here.', 'origin');
  const body = addFields.parse(request.body);
  const { data, items } = normalizeVisit({ ...body, status: 'visited' }, null, true);
  await prisma.$transaction(async tx => {
    await tx.event.update({ where: { id: event.id }, data: { ...eventData(body), estimatedCostCents: body.estimatedCostCents ?? null } });
    const visit = await tx.visit.upsert({ where: { eventId: event.id }, create: { eventId: event.id, ...data }, update: data });
    await tx.expenseItem.deleteMany({ where: { visitId: visit.id } });
    if (items.length) await tx.expenseItem.createMany({ data: items.map(item => ({ ...item, visitId: visit.id })) });
  });
  response.json({ event: toEventDetail(await getOwnedEventDetail(userId, event.id)) });
});

journalRouter.delete('/events/:eventId/unplanned-visit', requireAuth, async (request, response) => {
  const event = await getOwnedEventDetail(currentUser(request).id, request.params.eventId);
  if (event.origin !== 'UNPLANNED') throw invalid('Original planned events cannot be deleted from Journal.', 'origin');
  await prisma.event.delete({ where: { id: event.id } });
  response.status(204).end();
});

// The date selector includes actual visits outside the original trip dates.
journalRouter.get('/trips/:tripId/journal/dates', requireAuth, async (request, response) => {
  const trip = await getOwnedTrip(currentUser(request).id, request.params.tripId);
  const visits = await prisma.visit.findMany({ where: { event: { tripId: trip.id } }, select: { visitDate: true }, distinct: ['visitDate'], orderBy: { visitDate: 'asc' } });
  response.json({ dates: visits.map(visit => toDateString(visit.visitDate)) });
});
