import './setup.js';
import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';
import { HttpError } from '../src/lib/errors.js';
import { createGoogleRouteComputer, googleRouteBody, type RouteComputer, type Stop } from '../src/services/googleRoutes.js';

const result = { distanceMeters: 7400, durationSeconds: 1860, encodedPolyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' };
const date = '2027-06-13';
let computer: RouteComputer;
let calls: { ids: string[]; mode: string }[];
const app = createApp({ computeRoute: (stops, mode) => { calls.push({ ids: stops.map(s => s.id), mode }); return computer(stops, mode); } });
let agent: ReturnType<typeof request.agent>;
let tripId: string;
let userId: string;
const email = 'p5-routes@example.com';
const url = () => `/api/trips/${tripId}/days/${date}/route`;
before(async () => {
  await prisma.user.deleteMany({ where: { email } });
  agent = request.agent(app);
  userId = (await agent.post('/api/auth/register').send({ name: 'Routes', email, password: 'routes-tests-123' }).expect(201)).body.user.id;
});
beforeEach(async () => {
  calls = []; computer = async () => result;
  tripId = (await prisma.trip.create({ data: { userId, name: 'Routes trip', city: 'Rome', countryCode: 'IT', countryName: 'Italy', startDate: new Date('2027-06-12'), endDate: new Date('2027-06-16') } })).id;
});
afterEach(async () => { await prisma.trip.delete({ where: { id: tripId } }); });
after(async () => { await prisma.user.deleteMany({ where: { email } }); await prisma.$disconnect(); });
async function stops(count = 3) {
  const ids: string[] = [];
  for (let i = 0; i < count; i++) ids.push((await agent.post(`/api/trips/${tripId}/events`).send({ name: `Stop ${i}`, category: 'other', place: { address: 'Rome', lat: 41.89 + i / 1000, lng: 12.49 }, plannedDate: date }).expect(201)).body.event.id);
  return ids;
}

test('Google adapter preserves waypoint order, field mask, duration and safe upstream errors', async () => {
  const points = [{ lat: 1, lng: 2 }, { lat: 3, lng: 4 }, { lat: 5, lng: 6 }];
  const body = googleRouteBody(points, 'driving');
  assert.equal(body.optimizeWaypointOrder, false);
  assert.deepEqual(body.intermediates, [{ location: { latLng: { latitude: 3, longitude: 4 } } }]);
  const compute = createGoogleRouteComputer({ key: () => 'test-only', fetcher: async (_url, options) => {
    assert.match((options!.headers as Record<string, string>)['X-Goog-FieldMask'], /encodedPolyline/);
    return new Response(JSON.stringify({ routes: [{ distanceMeters: 7400, duration: '1860.5s', polyline: { encodedPolyline: 'test' } }] }));
  } });
  assert.equal((await compute(points as Stop[], 'driving')).durationSeconds, 1861);
  const noRoute = createGoogleRouteComputer({ key: () => 'test-only', fetcher: async () => new Response('{"routes":[]}') });
  await assert.rejects(noRoute(points as Stop[], 'driving'), (e: HttpError) => e.code === 'NO_ROUTE');
  const failed = createGoogleRouteComputer({ key: () => 'test-only', fetcher: async () => { throw new Error('timeout with private upstream details'); } });
  await assert.rejects(failed(points as Stop[], 'driving'), (e: HttpError) => e.code === 'ROUTE_UNAVAILABLE' && !e.message.includes('private'));
});

test('P5 cached GET does not compute; explicit POST follows persisted order and stale cache survives failure', async () => {
  const ids = await stops();
  assert.equal((await agent.get(url()).expect(200)).body.status, 'none');
  assert.equal(calls.length, 0);
  await agent.put(`/api/trips/${tripId}/days/${date}/order`).send({ eventIds: [ids[2], ids[0], ids[1]] }).expect(200);
  const calculated = await agent.post(url()).send({}).expect(200);
  assert.deepEqual(calls[0].ids, [ids[2], ids[0], ids[1]]);
  assert.equal(calculated.body.status, 'up_to_date');
  assert.equal((await agent.get(url()).expect(200)).body.status, 'up_to_date');
  await agent.patch(`/api/events/${ids[0]}`).send({ planningNote: 'Plan changed' }).expect(200);
  assert.equal((await agent.get(url()).expect(200)).body.status, 'stale');
  computer = async () => { throw new HttpError(502, 'ROUTE_UNAVAILABLE', 'Try again'); };
  await agent.post(url()).send({}).expect(502);
  assert.deepEqual((await agent.get(url()).expect(200)).body.route, calculated.body.route);
  assert.equal(await prisma.event.count({ where: { tripId } }), 3);
});

test('P5 rejects insufficient/oversized routes before Google and enforces ownership', async () => {
  await agent.post(url()).send({}).expect(422);
  await stops(1); await agent.post(url()).send({}).expect(422);
  await stops(27); await agent.post(url()).send({}).expect(422);
  assert.equal(calls.length, 0);
  await request(app).get(url()).expect(401);
  await agent.get(url().replace(tripId, '00000000-0000-4000-8000-000000000000')).expect(404);
});

function deferred<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done; }); return { promise, resolve }; }

test('P5 edits during computation reject the result and preserve the previous cache', async () => {
  const ids = await stops();
  const original = (await agent.post(url()).send({}).expect(200)).body.route;
  const started = deferred<void>(), finished = deferred<typeof result>();
  computer = async () => { started.resolve(); return finished.promise; };
  const pending = agent.post(url()).send({}).then(response => response);
  await started.promise;
  await agent.patch(`/api/events/${ids[0]}`).send({ plannedDate: null }).expect(200);
  finished.resolve(result);
  assert.equal((await pending).status, 409);
  const cached = (await agent.get(url()).expect(200)).body;
  assert.equal(cached.status, 'stale'); assert.deepEqual(cached.route, original);
});

test('P5 a slower earlier computation cannot overwrite a newer saved route', async () => {
  await stops();
  const started = deferred<void>(), finished = deferred<typeof result>();
  computer = async () => { started.resolve(); return finished.promise; };
  const earlier = agent.post(url()).send({}).then(response => response);
  await started.promise;
  computer = async () => ({ ...result, distanceMeters: 8000 });
  await agent.post(url()).send({}).expect(200);
  finished.resolve(result);
  assert.equal((await earlier).status, 409);
  assert.equal((await agent.get(url()).expect(200)).body.route.distanceMeters, 8000);
});
