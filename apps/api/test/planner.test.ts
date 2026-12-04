// Five API workflows against the separate test database. Fixtures are isolated
// from the demo trip so these tests can also exercise existing read-side services.
import './setup.js';
import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';

const app = createApp();
const email = 'planner-tests@example.com';
const outsiderEmail = 'planner-outsider@example.com';
const date = '2027-06-13';
const day = (value: string) => new Date(`${value}T00:00:00Z`);
let agent: ReturnType<typeof request.agent>;
let outsider: ReturnType<typeof request.agent>;
let userId: string;
let tripId: string;

before(async () => {
  await prisma.user.deleteMany({ where: { email: { in: [email, outsiderEmail] } } });
  agent = request.agent(app);
  const registered = await agent.post('/api/auth/register').send({ name: 'Planner', email, password: 'planner-test-123' }).expect(201);
  userId = registered.body.user.id;
  outsider = request.agent(app);
  await outsider.post('/api/auth/register').send({ name: 'Other', email: outsiderEmail, password: 'planner-test-123' }).expect(201);
});
beforeEach(async () => {
  const trip = await prisma.trip.create({ data: {
    userId, name: 'Planner workflow', city: 'Rome', countryCode: 'IT', countryName: 'Italy',
    startDate: day('2027-06-12'), endDate: day('2027-06-16'),
  } });
  tripId = trip.id;
});
afterEach(async () => { await prisma.trip.delete({ where: { id: tripId } }); });
after(async () => {
  await prisma.user.deleteMany({ where: { email: { in: [email, outsiderEmail] } } });
  await prisma.$disconnect();
});

const url = () => `/api/trips/${tripId}`;
async function addEvent(name: string, plannedDate: string | null = date, estimatedCostCents: number | null = 100) {
  const { body } = await agent.post(`${url()}/events`).send({
    name, category: 'sightseeing', place: { address: 'Pinned location in Rome', lat: 41.89, lng: 12.49 },
    plannedDate, estimatedCostCents,
  }).expect(201);
  return body.event;
}
async function list(plannedDate?: string) {
  const result = await agent.get(`${url()}/events`).query(plannedDate ? { date: plannedDate } : {}).expect(200);
  return result.body.events as { id: string; sortOrder: number; estimatedCostCents: number | null }[];
}
async function recordVisit(eventId: string) {
  await prisma.event.update({ where: { id: eventId }, data: {
    visit: { create: {
      status: 'VISITED', visitDate: day(date), visitTime: '09:00', actualCostCents: 1800,
      reflection: 'Keep this actual visit.',
      expenseItems: { create: { label: 'Admission', quantity: 1, unitAmountCents: 1800, sortOrder: 0 } },
    } },
    photos: { create: { mimeType: 'image/jpeg', byteSize: 3, data: Buffer.from([0xff, 0xd8, 0xff]), caption: 'Keep this photo', sortOrder: 0 } },
  } });
}
async function cacheRoute(routeDate: string, ids: string[], mode: 'DRIVING' | 'WALKING' = 'DRIVING') {
  await prisma.dayRoute.create({ data: {
    tripId, date: day(routeDate), travelMode: mode, stopEventIds: ids,
    distanceMeters: 1000, durationSeconds: 300, encodedPolyline: 'test-only',
    computedAt: new Date(Date.now() + 1000),
  } });
}

test('save five stops, reorder, move a day and update daily/expense summaries', async () => {
  const stops = await Promise.all(Array.from({ length: 5 }, (_, index) => addEvent(`Stop ${index + 1}`)));
  assert.deepEqual((await list(date)).map(event => event.sortOrder), [0, 1, 2, 3, 4]);
  const free = await addEvent('Free idea', null, 0);
  const unknown = await addEvent('Unknown estimate', null, null);
  const unplanned = await prisma.event.create({ data: {
    tripId, origin: 'UNPLANNED', name: 'Spontaneous visit', category: 'OTHER', address: 'Rome',
    lat: 41.89, lng: 12.49, sortOrder: 0,
    visit: { create: { status: 'VISITED', visitDate: day(date), actualCostCents: 500 } },
  } });
  const unscheduled = await list('unscheduled');
  assert.deepEqual(unscheduled.map(event => [event.id, event.estimatedCostCents]), [[free.id, 0], [unknown.id, null]]);
  assert.equal((await list()).some(event => event.id === unplanned.id), true);
  await agent.patch(`/api/events/${unplanned.id}`).send({ plannedDate: date }).expect(409);

  const ids = [stops[2], stops[4], stops[0], stops[3], stops[1]].map(event => event.id);
  await cacheRoute(date, stops.map(event => event.id));
  await agent.put(`${url()}/days/${date}/order`).send({ eventIds: ids }).expect(200);
  assert.deepEqual((await list(date)).map(event => event.id), ids);
  let days = (await agent.get(`${url()}/days`).expect(200)).body;
  assert.equal(days.days[1].routeStatus, 'stale');
  assert.equal(days.days[1].estimatedTotalCents, 500);
  assert.equal(days.unscheduledCount, 2);

  await agent.patch(`/api/events/${ids[0]}`).send({ plannedDate: '2027-06-14' }).expect(200);
  assert.deepEqual((await list(date)).map(event => event.id), ids.slice(1));
  assert.deepEqual((await list('2027-06-14')).map(event => event.id), [ids[0]]);
  days = (await agent.get(`${url()}/days`).expect(200)).body;
  assert.equal(days.days[1].stopCount, 4);
  assert.equal(days.days[2].routeStatus, 'insufficient_stops');
  await agent.patch(`/api/events/${ids[0]}`).send({ plannedDate: null }).expect(200);
  assert.deepEqual((await list('unscheduled')).map(event => event.id), [free.id, unknown.id, ids[0]]);
  const expenses = (await agent.get(`${url()}/expenses`).expect(200)).body;
  assert.equal(expenses.summary.estimatedTotalCents, 500);
  assert.equal(expenses.summary.recordedTotalCents, 500);
});

test('editing a plan preserves visits, gallery and actual spending', async () => {
  const event = await addEvent('Museum', date, 1800);
  const second = await addEvent('Second stop');
  await recordVisit(event.id);
  // Explicitly sending the same date must not append an existing event again.
  const changed = await agent.patch(`/api/events/${event.id}`).send({
    name: 'Museum morning', planningNote: 'Bring water.', estimatedCostCents: 2000, plannedDate: date,
  }).expect(200);
  assert.equal(changed.body.event.sortOrder, 0);
  assert.deepEqual((await list(date)).map(event => event.id), [event.id, second.id]);
  await agent.patch(`/api/events/${event.id}`).send({ plannedDate: '2027-06-14' }).expect(200);
  const detail = (await agent.get(`/api/events/${event.id}`).expect(200)).body.event;
  assert.equal(detail.name, 'Museum morning');
  assert.equal(detail.visit.visitDate, date);
  assert.equal(detail.visit.actualCostCents, 1800);
  assert.equal(detail.visit.reflection, 'Keep this actual visit.');
  assert.equal(detail.visit.expenseItems[0].totalCents, 1800);
  assert.equal(detail.photos[0].caption, 'Keep this photo');
  await agent.get(detail.photos[0].url).expect(200);
  const memories = (await agent.get(`${url()}/memories`).expect(200)).body;
  assert.deepEqual(memories.summary, { visitedCount: 1, photoCount: 1 });
  assert.equal(memories.memories[0].name, 'Museum morning');
  const expenses = (await agent.get(`${url()}/expenses`).expect(200)).body;
  assert.equal(expenses.summary.estimatedTotalCents, 2100);
  assert.equal(expenses.summary.recordedTotalCents, 1800);
});

test('extend then shorten a trip, keeping outside visits and moving plans to unscheduled', async () => {
  const existing = await addEvent('Unscheduled first', null, 0);
  const early = await addEvent('Early plan', '2027-06-12');
  const late = await addEvent('Late plan', '2027-06-16');
  await recordVisit(early.id);
  await cacheRoute('2027-06-12', [early.id]);
  await cacheRoute('2027-06-16', [late.id], 'WALKING');
  const extended = await agent.patch(url()).send({ endDate: '2027-06-17' }).expect(200);
  assert.equal(extended.body.trip.totalDays, 6);
  assert.equal(extended.body.movedToUnscheduled, 0);
  assert.equal((await agent.get(`/api/events/${late.id}`).expect(200)).body.event.plannedDate, '2027-06-16');
  const shortened = await agent.patch(url()).send({ startDate: '2027-06-14', endDate: '2027-06-15' }).expect(200);
  assert.equal(shortened.body.trip.totalDays, 2);
  assert.equal(shortened.body.movedToUnscheduled, 2);
  assert.deepEqual((await list('unscheduled')).map(event => event.id), [existing.id, early.id, late.id]);
  assert.equal(await prisma.dayRoute.count({ where: { tripId } }), 0);
  const memories = (await agent.get(`${url()}/memories?date=${date}`).expect(200)).body;
  assert.equal(memories.summary.visitedCount, 1);
  assert.equal(memories.memories[0].visitDate, date);
  assert.ok(memories.dates.some((entry: { date: string }) => entry.date === date));
  const expenses = (await agent.get(`${url()}/expenses`).expect(200)).body;
  assert.equal(expenses.summary.estimatedTotalCents, 200);
  assert.equal(expenses.summary.recordedTotalCents, 1800);
});

test('invalid dates/orders and another owner cannot change the plan', async () => {
  const first = await addEvent('First');
  const second = await addEvent('Second');
  await request(app).post(`${url()}/events`).send({}).expect(401);
  await agent.patch(`/api/events/${first.id}`).send({ plannedDate: '2027-06-30' }).expect(400);
  const invalid = await agent.put(`${url()}/days/${date}/order`).send({ eventIds: [first.id, first.id] }).expect(400);
  assert.equal(invalid.body.error.code, 'ORDER_MISMATCH');
  await agent.patch(url()).send({ endDate: '2027-06-12' }).expect(400);
  await outsider.get(`${url()}/events`).expect(404);
  await outsider.patch(`/api/events/${first.id}`).send({ name: 'Not mine' }).expect(404);
  await outsider.put(`${url()}/days/${date}/order`).send({ eventIds: [second.id, first.id] }).expect(404);
  await outsider.patch(url()).send({ endDate: '2027-06-17' }).expect(404);
  assert.deepEqual((await list(date)).map(event => event.id), [first.id, second.id]);
  assert.equal((await agent.get(url()).expect(200)).body.trip.endDate, '2027-06-16');
});

test('deleting an event cascades to visit/photos and refreshes memories and expenses', async () => {
  const event = await addEvent('Delete visit', date, 1800);
  await recordVisit(event.id);
  const visit = await prisma.visit.findUniqueOrThrow({ where: { eventId: event.id } });
  await agent.delete(`/api/events/${event.id}`).expect(204);
  await agent.get(`/api/events/${event.id}`).expect(404);
  assert.equal(await prisma.visit.count({ where: { eventId: event.id } }), 0);
  assert.equal(await prisma.photo.count({ where: { eventId: event.id } }), 0);
  assert.equal(await prisma.expenseItem.count({ where: { visitId: visit.id } }), 0);
  assert.equal((await agent.get(`${url()}/days`).expect(200)).body.days[1].stopCount, 0);
  assert.equal((await agent.get(`${url()}/memories`).expect(200)).body.summary.visitedCount, 0);
  assert.equal((await agent.get(`${url()}/expenses`).expect(200)).body.summary.recordedTotalCents, 0);
});
