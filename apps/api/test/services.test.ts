// Unit tests for the memory and expense calculations. No database needed.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { journalOrder } from '../src/lib/journalOrder.js';
import type { TripEventRecord } from '../src/lib/tripEvents.js';
import { buildExpenses } from '../src/services/expenses.js';
import { buildMemories } from '../src/services/memories.js';

const DAY = '2027-06-13';
const TRIP_DAYS = ['2027-06-12', '2027-06-13', '2027-06-14', '2027-06-15', '2027-06-16'];
let created = 0;

function event(overrides: Partial<TripEventRecord> & Pick<TripEventRecord, 'id' | 'name'>): TripEventRecord {
  created += 1;
  return {
    origin: 'planned',
    category: 'sightseeing',
    lat: 41.9,
    lng: 12.5,
    estimatedCostCents: null,
    plannedDate: DAY,
    sortOrder: 0,
    createdAt: new Date(Date.UTC(2026, 10, 20, 10, created)),
    visit: null,
    photoCount: 0,
    coverPhotoId: null,
    ...overrides,
  };
}

const visited = (visitTime: string | null, actualCostCents: number | null) => ({
  status: 'visited' as const, visitDate: DAY, visitTime, actualCostCents, reflection: null,
});

// The Figma prototype's day: screens 06, 07 and 08.
const romeDay = () => [
  event({ id: 'colosseum', name: 'Colosseum', estimatedCostCents: 1800, sortOrder: 0, visit: visited('09:00', 1800), photoCount: 1, coverPhotoId: 'p1' }),
  event({ id: 'lunch', name: 'Lunch in Trastevere', category: 'food_drink', estimatedCostCents: 2500, sortOrder: 1, visit: visited('13:00', 3200), photoCount: 1, coverPhotoId: 'p2' }),
  event({ id: 'pantheon', name: 'Pantheon', estimatedCostCents: 500, sortOrder: 2, visit: { ...visited(null, 0), status: 'skipped' } }),
  event({ id: 'sunset', name: 'Sunset by the Tiber', category: 'activities', estimatedCostCents: 0, sortOrder: 3 }),
  event({ id: 'gelato', name: 'Gelato on a whim', category: 'food_drink', origin: 'unplanned', plannedDate: null, visit: visited('15:30', 500), photoCount: 1, coverPhotoId: 'p3' }),
];

describe('journalOrder', () => {
  test('lists planned events by sortOrder, then other visits by time', () => {
    const events = romeDay().reverse();
    assert.deepEqual(journalOrder(events, DAY).map((item) => item.id), ['colosseum', 'lunch', 'pantheon', 'sunset', 'gelato']);
  });

  test('puts visits without a time after timed visits', () => {
    const events = [
      event({ id: 'untimed', name: 'Untimed', origin: 'unplanned', plannedDate: null, visit: visited(null, null) }),
      event({ id: 'late', name: 'Late', origin: 'unplanned', plannedDate: null, visit: visited('18:00', null) }),
      event({ id: 'early', name: 'Early', origin: 'unplanned', plannedDate: null, visit: visited('08:00', null) }),
    ];
    assert.deepEqual(journalOrder(events, DAY).map((item) => item.id), ['early', 'late', 'untimed']);
  });

  test('includes a planned event visited on another day in both days', () => {
    const moved = event({ id: 'moved', name: 'Moved', plannedDate: '2027-06-14', visit: visited('10:00', 900) });
    assert.deepEqual(journalOrder([moved], '2027-06-14').map((item) => item.id), ['moved']);
    assert.deepEqual(journalOrder([moved], DAY).map((item) => item.id), ['moved']);
  });
});

describe('buildExpenses', () => {
  test('matches the numbers on screen 08', () => {
    const result = buildExpenses(romeDay(), DAY, 'EUR');
    assert.deepEqual(result.summary, {
      estimatedTotalCents: 4800,
      plannedEventCount: 4,
      recordedTotalCents: 5500,
      recordedEventCount: 4,
      eventCount: 5,
      differenceCents: 700,
    });
    assert.deepEqual(result.byCategory, [
      { category: 'sightseeing', estimatedCents: 2300, recordedCents: 1800, missingCount: 0 },
      { category: 'food_drink', estimatedCents: 2500, recordedCents: 3700, missingCount: 0 },
      { category: 'activities', estimatedCents: 0, recordedCents: null, missingCount: 1 },
      { category: 'other', estimatedCents: 0, recordedCents: null, missingCount: 0 },
    ]);
    assert.deepEqual(result.missing, [{ eventId: 'sunset', name: 'Sunset by the Tiber', plannedDate: DAY }]);
  });

  test('builds rows in journal order with unplanned estimates as null', () => {
    const { rows } = buildExpenses(romeDay(), DAY, 'EUR');
    assert.deepEqual(rows.map((row) => [row.name, row.estimatedCents, row.actualCents, row.status]), [
      ['Colosseum', 1800, 1800, 'visited'],
      ['Lunch in Trastevere', 2500, 3200, 'visited'],
      ['Pantheon', 500, 0, 'skipped'],
      ['Sunset by the Tiber', 0, null, 'planned'],
      ['Gelato on a whim', null, 500, 'visited'],
    ]);
  });

  test('does not count a missing actual cost as zero', () => {
    const events = [event({ id: 'a', name: 'A', estimatedCostCents: 1000, visit: visited('10:00', null) })];
    const result = buildExpenses(events, DAY, 'EUR');
    assert.equal(result.summary.recordedEventCount, 0);
    assert.equal(result.summary.recordedTotalCents, 0);
    assert.equal(result.byCategory[0].recordedCents, null);
    assert.equal(result.missing.length, 1);
  });

  test('covers the whole trip, including unscheduled planned events', () => {
    const events = [
      ...romeDay(),
      event({ id: 'later', name: 'Later', plannedDate: '2027-06-15', estimatedCostCents: 1000 }),
      event({ id: 'idea', name: 'Idea', plannedDate: null, estimatedCostCents: 300 }),
    ];
    const result = buildExpenses(events, 'all', 'EUR');
    assert.equal(result.scope, 'trip');
    assert.equal(result.date, null);
    assert.deepEqual(result.rows.map((row) => row.eventId), ['colosseum', 'lunch', 'pantheon', 'sunset', 'gelato', 'later', 'idea']);
    assert.equal(result.summary.estimatedTotalCents, 6100);
    assert.deepEqual(result.missing.map((item) => [item.eventId, item.plannedDate]), [
      ['sunset', DAY], ['later', '2027-06-15'], ['idea', null],
    ]);
  });

  test('returns an empty summary for a day without events', () => {
    const result = buildExpenses(romeDay(), '2027-06-12', 'EUR');
    assert.equal(result.rows.length, 0);
    assert.equal(result.summary.differenceCents, 0);
  });
});

describe('buildMemories', () => {
  test('numbers one day by journal position, as on screen 07', () => {
    const result = buildMemories(romeDay(), TRIP_DAYS, DAY);
    assert.equal(result.scope, 'day');
    assert.deepEqual(result.memories.map((memory) => [memory.number, memory.name]), [
      [1, 'Colosseum'], [2, 'Lunch in Trastevere'], [5, 'Gelato on a whim'],
    ]);
    assert.deepEqual(result.summary, { visitedCount: 3, photoCount: 3 });
    assert.equal(result.memories[0].coverPhotoUrl, '/api/photos/p1/file');
  });

  test('numbers the whole trip by visit date and time', () => {
    const events = [
      ...romeDay(),
      event({ id: 'day1', name: 'Day one', plannedDate: '2027-06-12', visit: { ...visited('20:00', 0), visitDate: '2027-06-12' } }),
    ];
    const result = buildMemories(events, TRIP_DAYS, 'all');
    assert.equal(result.scope, 'trip');
    assert.equal(result.date, null);
    assert.deepEqual(result.memories.map((memory) => [memory.number, memory.name]), [
      [1, 'Day one'], [2, 'Colosseum'], [3, 'Lunch in Trastevere'], [4, 'Gelato on a whim'],
    ]);
  });

  test('lists every trip day with its memory count, plus visit dates outside the trip', () => {
    const events = [...romeDay(), event({ id: 'after', name: 'After', visit: { ...visited('10:00', 0), visitDate: '2027-06-20' } })];
    const { dates } = buildMemories(events, TRIP_DAYS, 'all');
    assert.deepEqual(dates, [
      { date: '2027-06-12', memoryCount: 0 },
      { date: '2027-06-13', memoryCount: 3 },
      { date: '2027-06-14', memoryCount: 0 },
      { date: '2027-06-15', memoryCount: 0 },
      { date: '2027-06-16', memoryCount: 0 },
      { date: '2027-06-20', memoryCount: 1 },
    ]);
  });

  test('leaves out skipped and planned events', () => {
    const names = buildMemories(romeDay(), TRIP_DAYS, 'all').memories.map((memory) => memory.name);
    assert.ok(!names.includes('Pantheon'));
    assert.ok(!names.includes('Sunset by the Tiber'));
  });
});
