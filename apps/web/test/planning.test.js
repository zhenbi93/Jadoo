import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultTripDay, eventDraft, eventPayload, moneyToCents, travelDateErrors } from '../src/lib/planning.js';
import { paths } from '../src/routes/paths.js';

const trip = { startDate: '2027-06-12', endDate: '2027-06-16' };
const place = { name: 'Museum', address: 'Rome', lat: 41.89, lng: 12.49 };

test('event form converts decimal input and keeps free/unknown and place/event names distinct', () => {
  const draft = { ...eventDraft({ place, date: '2027-06-13' }), name: 'My morning', estimatedCost: '10.10' };
  const { payload, errors } = eventPayload(trip, draft, place);
  assert.deepEqual(errors, {});
  assert.equal(payload.estimatedCostCents, 1010);
  assert.equal(payload.place.name, 'Museum');
  assert.equal(payload.name, 'My morning');
  assert.equal(moneyToCents(''), null);
  assert.equal(moneyToCents('0'), 0);
  assert.ok(Number.isNaN(moneyToCents('1.001')));
  assert.ok(eventPayload(trip, { ...draft, plannedDate: '2027-06-30' }, place).errors.plannedDate);
});

test('date context survives URL building and existing event dates override new-event defaults', () => {
  assert.equal(paths.explore('trip', { date: '2027-06-13', event: 'stop' }), '/trips/trip/explore?event=stop&date=2027-06-13');
  assert.equal(paths.itinerary('trip', 'unscheduled', { event: 'stop', mode: 'driving' }), '/trips/trip/itinerary/unscheduled?event=stop');
  assert.equal(defaultTripDay(trip, '2027-06-14'), '2027-06-14');
  assert.equal(defaultTripDay(trip, '2026-12-03'), trip.startDate);
  const event = { name: 'Saved', category: 'other', place, plannedDate: null, estimatedCostCents: 0 };
  assert.equal(eventDraft({ event, place, date: '2027-06-13' }).plannedDate, 'unscheduled');
});

test('travel date editing validates real dates and retains the existing end-after-start rule', () => {
  assert.deepEqual(travelDateErrors(trip), {});
  assert.ok(travelDateErrors({ startDate: '2027-02-30', endDate: '2027-06-16' }).startDate);
  assert.ok(travelDateErrors({ startDate: '2027-06-12', endDate: '2027-06-12' }).endDate);
});
