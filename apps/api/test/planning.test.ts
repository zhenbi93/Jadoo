import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDays, eventInput, planningDate, requireExactOrder, routeStatus } from '../src/lib/planning.js';

const day = (value: string) => new Date(`${value}T00:00:00Z`);
const trip = { startDate: day('2027-06-12'), endDate: day('2027-06-16') };
const input = { name: '  Riverside  ', category: 'other', place: { address: 'Pinned location', lat: 41.89, lng: 12.49 } };

test('event input keeps free and unknown distinct and validates the planning fields', () => {
  assert.equal(eventInput.parse({ ...input, estimatedCostCents: 0 }).estimatedCostCents, 0);
  assert.equal(eventInput.parse({ ...input, estimatedCostCents: null }).estimatedCostCents, null);
  assert.equal(eventInput.parse(input).name, 'Riverside');
  for (const change of [{ category: 'shopping' }, { estimatedCostCents: -1 }, { place: { ...input.place, lat: 91 } }]) {
    assert.equal(eventInput.safeParse({ ...input, ...change }).success, false);
  }
  assert.equal(planningDate(trip, 'unscheduled'), null);
  assert.equal(planningDate(trip, '2027-06-16')?.getTime(), trip.endDate.getTime());
  assert.throws(() => planningDate(trip, '2027-06-17'), { code: 'VALIDATION_ERROR' });
});

test('reorder accepts a full permutation and rejects duplicates or a different membership', () => {
  requireExactOrder(['a', 'b', 'c'], ['c', 'a', 'b']);
  assert.throws(() => requireExactOrder(['a', 'b', 'c'], ['a', 'a', 'c']), { code: 'ORDER_MISMATCH' });
  assert.throws(() => requireExactOrder(['a', 'b', 'c'], ['a', 'b', 'other']), { code: 'ORDER_MISMATCH' });
});

test('day summaries include empty days, unscheduled counts and route freshness', () => {
  const events = [
    { id: 'a', plannedDate: day('2027-06-13'), sortOrder: 0, estimatedCostCents: 1800, updatedAt: day('2027-06-01') },
    { id: 'b', plannedDate: day('2027-06-13'), sortOrder: 1, estimatedCostCents: null, updatedAt: day('2027-06-01') },
    { id: 'c', plannedDate: null, sortOrder: 0, estimatedCostCents: 0, updatedAt: day('2027-06-01') },
  ];
  const route = { date: day('2027-06-13'), stopEventIds: ['a', 'b'], computedAt: day('2027-06-02') };
  const result = buildDays(trip, events, [route]);
  assert.equal(result.days.length, 5);
  assert.equal(result.unscheduledCount, 1);
  assert.equal(result.days[0].routeStatus, 'insufficient_stops');
  assert.deepEqual(result.days[1], { date: '2027-06-13', dayNumber: 2, stopCount: 2, estimatedTotalCents: 1800, routeStatus: 'up_to_date' });
  assert.equal(routeStatus(events.slice(0, 2)), 'none');
  assert.equal(routeStatus([events[1], events[0]], route), 'stale');
  assert.equal(routeStatus([{ ...events[0], updatedAt: day('2027-06-03') }, events[1]], route), 'stale');
});
