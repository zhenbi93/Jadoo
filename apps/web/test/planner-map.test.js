import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeCandidate, pinCandidate, moveStop, decodePolyline, routeSummary, placeSearchRequest } from '../src/lib/plannerMap.js';

test('Places and manual pins retain coordinates without inventing a street address', () => {
  const place = placeCandidate({ id: 'google-id', displayName: 'Museum', formattedAddress: 'Rome', location: { lat: () => 41.9, lng: () => 12.5 } });
  assert.deepEqual(place, { name: 'Museum', googlePlaceId: 'google-id', address: 'Rome', lat: 41.9, lng: 12.5 });
  const pin = pinCandidate({ lat: 41.89, lng: 12.49 });
  assert.equal(pin.name, null);
  assert.equal(pin.googlePlaceId, null);
  assert.match(pin.address, /^Coordinates:/);
});

test('arbitrary stop moves retain every other stop and support both directions', () => {
  const events = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }));
  assert.deepEqual(moveStop(events, 'e', 'b').map(e => e.id), ['a', 'e', 'b', 'c', 'd']);
  assert.deepEqual(moveStop(events, 'a', 'd').map(e => e.id), ['b', 'c', 'd', 'a', 'e']);
  assert.deepEqual(events.map(e => e.id), ['a', 'b', 'c', 'd', 'e']);
});

test('route polyline decodes Google precision and summary excludes stop durations', () => {
  assert.deepEqual(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@'), [{ lat: 38.5, lng: -120.2 }, { lat: 40.7, lng: -120.95 }, { lat: 43.252, lng: -126.453 }]);
  assert.equal(routeSummary({ distanceMeters: 7400, durationSeconds: 1860 }), '7.4 km · 31 min driving');
});


test('Places requests English labels while retaining the original query and trip location bias', () => {
  const center = { lat: 41.89, lng: 12.49 };
  const request = placeSearchRequest('  Galleria Doria Pamphilj, Rome  ', center);
  assert.equal(request.language, 'en-US');
  assert.equal(request.textQuery, 'Galleria Doria Pamphilj, Rome');
  assert.deepEqual(request.locationBias, { center, radius: 15000 });
  assert.equal(request.locationRestriction, undefined);
});
