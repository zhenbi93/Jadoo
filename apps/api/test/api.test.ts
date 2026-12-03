// Integration tests against the test database (DATABASE_URL_TEST), using the demo seed data.
import './setup.js';
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import request from 'supertest';
import { DEMO_IDS, DEMO_USER, seedDemoData } from '../prisma/seed.js';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';

const app = createApp();
const OTHER_EMAIL = 'other.traveller@example.com';

async function loggedIn(email = DEMO_USER.email, password = DEMO_USER.password) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return agent;
}

before(async () => {
  await prisma.user.deleteMany({ where: { email: OTHER_EMAIL } });
  await seedDemoData(prisma);
});

after(async () => {
  await prisma.user.deleteMany({ where: { email: OTHER_EMAIL } });
  await prisma.$disconnect();
});

describe('authentication', () => {
  test('rejects requests without a session', async () => {
    const response = await request(app).get(`/api/trips/${DEMO_IDS.rome}`).expect(401);
    assert.equal(response.body.error.code, 'UNAUTHENTICATED');
  });

  test('rejects a wrong password', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: DEMO_USER.email, password: 'wrong-password-1' })
      .expect(401);
    assert.equal(response.body.error.code, 'INVALID_CREDENTIALS');
  });

  test('logs in, returns the user, and logs out', async () => {
    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({ email: ' ALEX@example.com ', password: DEMO_USER.password }).expect(200);
    const cookie = String(login.headers['set-cookie']);
    assert.match(cookie, /jadoo_session=/);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);

    const me = await agent.get('/api/auth/me').expect(200);
    assert.deepEqual(Object.keys(me.body.user).sort(), ['createdAt', 'email', 'id', 'name']);
    assert.equal(me.body.user.name, 'Alex Morgan');

    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
  });

  test('validates registration and rejects a taken email', async () => {
    const invalid = await request(app).post('/api/auth/register').send({ name: 'A', email: 'nope', password: 'short' }).expect(400);
    assert.equal(invalid.body.error.code, 'VALIDATION_ERROR');
    assert.ok(invalid.body.error.details.email);
    assert.ok(invalid.body.error.details.password);

    const taken = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Someone', email: DEMO_USER.email, password: 'password-123' })
      .expect(409);
    assert.equal(taken.body.error.code, 'EMAIL_TAKEN');
  });
});

describe('ownership', () => {
  test("returns 404 for another user's trip, event, and photo", async () => {
    const other = request.agent(app);
    await other.post('/api/auth/register').send({ name: 'Other', email: OTHER_EMAIL, password: 'password-123' }).expect(201);

    for (const path of [
      `/api/trips/${DEMO_IDS.rome}`,
      `/api/trips/${DEMO_IDS.rome}/memories`,
      `/api/trips/${DEMO_IDS.rome}/expenses`,
      `/api/events/${DEMO_IDS.colosseum}`,
      `/api/photos/${DEMO_IDS.colosseumPhoto}/file`,
    ]) {
      const response = await other.get(path).expect(404);
      assert.equal(response.body.error.code, 'NOT_FOUND', path);
    }
  });

  test('returns 404 for ids that are not UUIDs and for unknown endpoints', async () => {
    const agent = await loggedIn();
    await agent.get('/api/trips/rome').expect(404);
    const unknown = await agent.get('/api/nothing-here').expect(404);
    assert.equal(unknown.body.error.code, 'NOT_FOUND');
  });

  test('returns client errors from Express and body-parser with their own status', async () => {
    const tooLarge = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ email: 'a@example.com', password: 'x'.repeat(200_000) }))
      .expect(413);
    assert.equal(tooLarge.body.error.code, 'PAYLOAD_TOO_LARGE');

    const agent = await loggedIn();
    const badEncoding = await agent.get('/api/trips/%E0%A4%A').expect(400);
    assert.equal(badEncoding.body.error.code, 'VALIDATION_ERROR');
  });
});

describe('trip, memories, expenses, events, and photos', () => {
  test('lists the signed-in user’s trips with filters, counts, and the current trip', async () => {
    await request(app).get('/api/trips').expect(401);
    const agent = await loggedIn();
    const { body: all } = await agent.get('/api/trips?today=2027-06-13').expect(200);
    assert.deepEqual(all.trips.map((trip: { id: string }) => trip.id), [DEMO_IDS.rome, DEMO_IDS.london, DEMO_IDS.helsinki]);
    assert.deepEqual(all.counts, { all: 3, upcoming: 1, past: 1 });
    assert.equal(all.current.dayNumber, 2);
    assert.equal(all.current.coverPhotoUrl, `/api/photos/${DEMO_IDS.colosseumPhoto}/file`);

    const { body: upcoming } = await agent.get('/api/trips?filter=upcoming&today=2027-06-13').expect(200);
    assert.deepEqual(upcoming.trips.map((trip: { id: string }) => trip.id), [DEMO_IDS.london]);
    assert.deepEqual(upcoming.counts, all.counts);
    assert.equal(upcoming.current.id, DEMO_IDS.rome);

    const { body: past } = await agent.get('/api/trips?filter=past&today=2027-06-13').expect(200);
    assert.deepEqual(past.trips.map((trip: { id: string }) => trip.id), [DEMO_IDS.helsinki]);
  });

  test('validates and saves a trip to the signed-in account for future sessions', async () => {
    const credentials = { email: 'trip.creator@example.com', password: 'password-123' };
    const draft = {
      name: ' A new adventure ', city: 'Rome', region: 'Lazio', countryCode: 'IT', countryName: 'Italy',
      startDate: '2027-09-01', endDate: '2027-09-05',
    };
    await request(app).post('/api/trips').send(draft).expect(401);
    const creator = request.agent(app);
    const { body: registration } = await creator.post('/api/auth/register').send({
      name: 'Trip Creator', ...credentials,
    }).expect(201);

    try {
      const invalid = await creator.post('/api/trips').send({ ...draft, endDate: draft.startDate }).expect(400);
      assert.ok(invalid.body.error.details.endDate);
      const { body: empty } = await creator.get('/api/trips').expect(200);
      assert.deepEqual(empty.trips, []);

      const { body: created } = await creator.post('/api/trips').send({ ...draft, userId: DEMO_IDS.user }).expect(201);
      const { trip } = created;
      assert.equal(trip.name, draft.name.trim());
      assert.equal(trip.region, draft.region);
      assert.equal(trip.startDate, draft.startDate);
      assert.equal(trip.endDate, draft.endDate);
      assert.equal(trip.totalDays, 5);
      assert.equal(trip.coverPhotoUrl, null);
      const session = await loggedIn(credentials.email, credentials.password);
      const { body: list } = await session.get('/api/trips?today=2027-08-01').expect(200);
      assert.deepEqual(list.trips.map((record: { id: string }) => record.id), [trip.id]);
      await session.get(`/api/trips/${trip.id}`).expect(200);

      const demo = await loggedIn();
      await demo.get(`/api/trips/${trip.id}`).expect(404);
      const { body: otherList } = await demo.get('/api/trips').expect(200);
      assert.equal(otherList.counts.all, 3);
    } finally {
      await prisma.user.delete({ where: { id: registration.user.id } });
    }
  });

  test('GET /trips/:tripId derives status and the cover photo', async () => {
    const agent = await loggedIn();
    const { body } = await agent.get(`/api/trips/${DEMO_IDS.rome}?today=2027-06-13`).expect(200);
    assert.equal(body.trip.name, 'A Roman holiday');
    assert.equal(body.trip.destination, 'Rome, Italy');
    assert.equal(body.trip.totalDays, 5);
    assert.equal(body.trip.status, 'in_progress');
    assert.equal(body.trip.dayNumber, 2);
    assert.equal(body.trip.coverPhotoUrl, `/api/photos/${DEMO_IDS.colosseumPhoto}/file`);

    const upcoming = await agent.get(`/api/trips/${DEMO_IDS.rome}?today=2027-01-01`).expect(200);
    assert.equal(upcoming.body.trip.status, 'upcoming');
    assert.equal(upcoming.body.trip.dayNumber, null);

    await agent.get(`/api/trips/${DEMO_IDS.rome}?today=13-06-2027`).expect(400);
  });

  test('GET /trips/:tripId/memories for one day and for the whole trip', async () => {
    const agent = await loggedIn();
    const day = await agent.get(`/api/trips/${DEMO_IDS.rome}/memories?date=2027-06-13`).expect(200);
    assert.equal(day.body.scope, 'day');
    assert.deepEqual(day.body.summary, { visitedCount: 3, photoCount: 3 });
    assert.deepEqual(day.body.memories.map((memory: { number: number; name: string }) => [memory.number, memory.name]), [
      [1, 'Colosseum'], [2, 'Lunch in Trastevere'], [5, 'Gelato on a whim'],
    ]);
    assert.equal(day.body.dates.length, 5);
    assert.deepEqual(day.body.dates[1], { date: '2027-06-13', memoryCount: 3 });

    const trip = await agent.get(`/api/trips/${DEMO_IDS.rome}/memories`).expect(200);
    assert.equal(trip.body.scope, 'trip');
    assert.deepEqual(trip.body.memories.map((memory: { number: number }) => memory.number), [1, 2, 3]);

    const invalid = await agent.get(`/api/trips/${DEMO_IDS.rome}/memories?date=tomorrow`).expect(400);
    assert.ok(invalid.body.error.details.date);
  });

  test('GET /trips/:tripId/expenses matches screen 08', async () => {
    const agent = await loggedIn();
    const { body } = await agent.get(`/api/trips/${DEMO_IDS.rome}/expenses?date=2027-06-13`).expect(200);
    assert.equal(body.currency, 'EUR');
    assert.equal(body.summary.estimatedTotalCents, 4800);
    assert.equal(body.summary.recordedTotalCents, 5500);
    assert.equal(body.summary.differenceCents, 700);
    assert.equal(body.summary.recordedEventCount, 4);
    assert.equal(body.summary.eventCount, 5);
    assert.deepEqual(body.missing, [{ eventId: DEMO_IDS.sunset, name: 'Sunset by the Tiber', plannedDate: '2027-06-13' }]);
    assert.deepEqual(body.rows.map((row: { name: string }) => row.name), [
      'Colosseum', 'Lunch in Trastevere', 'Pantheon', 'Sunset by the Tiber', 'Gelato on a whim',
    ]);
  });

  test('GET /events/:eventId returns the visit, expense items, and photo metadata', async () => {
    const agent = await loggedIn();
    const { body } = await agent.get(`/api/events/${DEMO_IDS.lunch}`).expect(200);
    assert.equal(body.event.status, 'visited');
    assert.equal(body.event.category, 'food_drink');
    assert.equal(body.event.visit.actualCostCents, 3200);
    assert.deepEqual(body.event.visit.expenseItems.map((item: { label: string; totalCents: number }) => [item.label, item.totalCents]), [
      ['Cacio e pepe', 1400], ['Carciofi alla giudia', 1000], ['House wine', 800],
    ]);
    assert.equal(body.event.photos.length, 1);
    assert.equal(body.event.photos[0].url, `/api/photos/${DEMO_IDS.lunchPhoto}/file`);
    assert.equal(body.event.photos[0].data, undefined);
  });

  test('GET /photos/:photoId/file returns the image bytes', async () => {
    const agent = await loggedIn();
    const response = await agent.get(`/api/photos/${DEMO_IDS.colosseumPhoto}/file`).buffer(true).expect(200);
    assert.equal(response.headers['content-type'], 'image/jpeg');
    assert.equal(response.headers['cache-control'], 'private, max-age=3600');
    assert.equal(response.body.subarray(0, 2).toString('hex'), 'ffd8');
  });
});
