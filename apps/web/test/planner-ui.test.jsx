// Component workflows use the real Express app and independent test database.
import './dom.mjs';
import '../../api/test/setup.ts';
import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { act, cleanup, fireEvent, render as rtlRender, renderHook, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useOutletContext, useParams, createMemoryRouter, RouterProvider } from 'react-router-dom';
import { createApp } from '../../api/src/app.ts';
import { HttpError } from '../../api/src/lib/errors.ts';
import { prisma } from '../../api/src/db.ts';
import EventEditorDialog from '../src/components/planner/EventEditorDialog.jsx';
import PlannerEventDialog from '../src/components/planner/PlannerEventDialog.jsx';
import ItineraryPage from '../src/pages/ItineraryPage.jsx';
import ExplorePage from '../src/pages/ExplorePage.jsx';
import TripLayout from '../src/layouts/TripLayout.jsx';
import { useApiData } from '../src/lib/useApiData.js';

const email = 'p2-components@example.com';
const originalFetch = globalThis.fetch;
const place = { name: 'Museum', address: 'Rome', lat: 41.89, lng: 12.49 };
let routeComputer = async () => ({ distanceMeters: 7400, durationSeconds: 1860, encodedPolyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' });
let server;
let cookie;
let base;
let userId;
let trip;

before(async () => {
  await prisma.user.deleteMany({ where: { email } });
  server = createApp({ computeRoute: (...args) => routeComputer(...args) }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  const response = await originalFetch(`${base}/api/auth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'P2 components', email, password: 'component-test-123' }),
  });
  assert.equal(response.status, 201);
  cookie = response.headers.get('set-cookie').split(';')[0];
  userId = (await response.json()).user.id;
  // Browser requests are relative and use cookies; reproduce that only for this local test server.
  globalThis.fetch = (input, options = {}) => originalFetch(new URL(input, base), {
    ...options, headers: { ...options.headers, Cookie: cookie },
  });
});
beforeEach(async () => {
  routeComputer = async () => ({ distanceMeters: 7400, durationSeconds: 1860, encodedPolyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' });
  const created = await prisma.trip.create({ data: {
    userId, name: 'Component trip', city: 'Rome', countryCode: 'IT', countryName: 'Italy',
    startDate: new Date('2027-06-12'), endDate: new Date('2027-06-16'),
  } });
  trip = (await (await fetch(`/api/trips/${created.id}`)).json()).trip;
});
afterEach(async () => { cleanup(); await prisma.trip.delete({ where: { id: trip.id } }); });
after(async () => {
  globalThis.fetch = originalFetch;
  await new Promise(resolve => server.close(resolve));
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});
function render(ui) {
  const element = ui.type === MemoryRouter ? ui.props.children : ui;
  if (ui.type === RouterProvider) return rtlRender(ui);
  return rtlRender(<RouterProvider router={createMemoryRouter([{ path: '*', element }], { initialEntries: ui.props.initialEntries })} />);
}
const activeScope = () => { const dialogs = screen.queryAllByRole('dialog'); return dialogs.length ? within(dialogs.at(-1)) : screen; };
const click = name => fireEvent.click(activeScope().getByRole('button', { name, exact: true }));
const change = (label, value) => fireEvent.change(activeScope().getByLabelText(label), { target: { value } });

test('reload is explicit and a different resource never exposes the previous resource data', async () => {
  const resolvers = new Map();
  const { result, rerender } = renderHook(({ id }) => useApiData(() => new Promise(resolve => resolvers.set(id, resolve)), [id]), { initialProps: { id: 'a' } });
  await act(async () => resolvers.get('a')({ name: 'A' }));
  assert.equal(result.current.data.name, 'A');
  rerender({ id: 'b' });
  assert.equal(result.current.data, null);
  await act(async () => resolvers.get('b')({ name: 'B' }));
  await act(async () => result.current.reload());
  assert.equal(result.current.data.name, 'B');
  await act(async () => resolvers.get('b')({ name: 'Reloaded B' }));
  assert.equal(result.current.data.name, 'Reloaded B');
});

test('new-event form cancels without writing, saves real input, and retains a server-rejected draft', async () => {
  let closed = 0;
  let saved;
  const view = render(<EventEditorDialog trip={trip} place={place} defaultDate="2027-06-13" onClose={() => { closed++; }} onSaved={event => { saved = event; }} />);
  change('Event name', 'Unsaved idea');
  click('Cancel');
  assert.ok(screen.getByRole('dialog', { name: 'Leave this draft?' }));
  click('Discard draft');
  assert.equal(closed, 1);
  assert.equal(await prisma.event.count({ where: { tripId: trip.id } }), 0);
  view.unmount();
  render(<EventEditorDialog trip={trip} place={place} defaultDate="2027-06-13" onClose={() => {}} onSaved={event => { saved = event; }} />);
  change('Event name', 'A real morning');
  change('Estimated cost · EUR', '10.10');
  click('Save event');
  await waitFor(() => assert.equal(saved?.name, 'A real morning'));
  assert.equal(saved.estimatedCostCents, 1010);
  assert.equal(saved.plannedDate, '2027-06-13');
  cleanup();
  await prisma.trip.update({ where: { id: trip.id }, data: { endDate: new Date('2027-06-14') } });
  render(<EventEditorDialog trip={trip} place={place} defaultDate="2027-06-16" onClose={() => {}} onSaved={() => assert.fail('Rejected draft was saved')} />);
  change('Event name', 'Keep my text');
  click('Save event');
  await screen.findAllByText('Choose a date within this trip.');
  assert.equal(screen.getByLabelText('Event name').value, 'Keep my text');
  assert.equal(await prisma.event.count({ where: { tripId: trip.id } }), 1);
});

test('shared detail edits, moves and deletes an event while expenses follow the saved plan', async () => {
  const response = await fetch(`/api/trips/${trip.id}/events`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Original', category: 'other', place, plannedDate: '2027-06-13', estimatedCostCents: 1000 }) });
  const event = (await response.json()).event;
  let changes = 0;
  let closed = false;
  render(<MemoryRouter><PlannerEventDialog trip={trip} eventId={event.id} onChanged={() => { changes++; }} onClose={() => { closed = true; }} /></MemoryRouter>);
  await screen.findByRole('heading', { name: 'Original' });
  click('Edit event');
  change('Event name', 'Edited stop');
  change('Estimated cost · EUR', '20.25');
  click('Save changes');
  await screen.findByRole('heading', { name: 'Edited stop' });
  click('Move event');
  change('Planned day', '2027-06-14');
  click('Move event');
  await screen.findByText('14 June 2027');
  let expenses = await (await fetch(`/api/trips/${trip.id}/expenses`)).json();
  assert.equal(expenses.summary.estimatedTotalCents, 2025);
  click('Delete event');
  assert.match(screen.getByText(/permanently removes/).textContent, /photos/);
  click('Delete event');
  await waitFor(() => assert.equal(closed, true));
  assert.equal(changes, 3);
  expenses = await (await fetch(`/api/trips/${trip.id}/expenses`)).json();
  assert.equal(expenses.summary.eventCount, 0);
});

test('travel-date dialog refreshes shared trip context and replaces an out-of-range itinerary URL', async () => {
  function Probe() {
    const { trip: current } = useOutletContext();
    const { date } = useParams();
    return <p>{date} / {current.totalDays}</p>;
  }
  render(<MemoryRouter initialEntries={[`/trips/${trip.id}/itinerary/2027-06-16`]}>
    <Routes><Route path="/trips/:tripId" element={<TripLayout />}><Route path="itinerary/:date" element={<Probe />} /></Route></Routes>
  </MemoryRouter>);
  await screen.findByText('2027-06-16 / 5');
  click('Edit travel dates');
  change('End date', '2027-06-15');
  click('Save travel dates');
  await screen.findByText('2027-06-12 / 4');
  assert.match(screen.getByRole('status').textContent, /Travel dates saved/);
  assert.equal((await prisma.trip.findUniqueOrThrow({ where: { id: trip.id } })).endDate.toISOString().slice(0, 10), '2027-06-15');
});


test('P3 previews without writing, protects dirty navigation, saves once and edits after reload', async () => {
  function TestMap({ onCandidate, dropping }) {
    return <button onClick={() => onCandidate({ ...place, name: dropping ? null : 'Search result' })}>Preview {dropping ? 'pin' : 'search result'}</button>;
  }
  const router = createMemoryRouter([{ path: '/trips/:tripId', element: <TripLayout />, children: [
    { path: 'explore', element: <ExplorePage MapComponent={TestMap} /> },
    { path: 'itinerary/:date', element: <p>Itinerary destination</p> },
  ] }], { initialEntries: [`/trips/${trip.id}/explore?date=2027-06-13`] });
  render(<RouterProvider router={router} />);
  await screen.findByText('Preview search result');
  click('Preview search result');
  assert.equal(await prisma.event.count({ where: { tripId: trip.id } }), 0);
  change('Event name', 'My new stop');
  fireEvent.click(screen.getByRole('link', { name: '← Return to itinerary' }));
  await screen.findByRole('dialog', { name: 'Leave this draft?' });
  click('Keep editing');
  assert.equal(screen.getByLabelText('Event name').value, 'My new stop');
  click('Save event');
  await screen.findByText('Event saved.');
  await waitFor(() => assert.ok(router.state.location.search.includes('event=')));
  await screen.findByRole('button', { name: 'Save changes' });
  change('Event name', 'Edited on map');
  click('Save changes');
  await screen.findByRole('button', { name: '1. Edited on map' });
  assert.equal(await prisma.event.count({ where: { tripId: trip.id } }), 1);
  assert.equal((await prisma.event.findFirstOrThrow({ where: { tripId: trip.id } })).plannedDate.toISOString().slice(0, 10), '2027-06-13');
  change('Event name', 'Discard me');
  fireEvent.click(screen.getByRole('link', { name: '← Return to itinerary' }));
  click('Discard draft');
  await screen.findByText('Itinerary destination');
  assert.equal((await prisma.event.findFirstOrThrow({ where: { tripId: trip.id } })).name, 'Edited on map');
});


test('P4 reorders five stops, reloads persisted order, moves to unscheduled and carries add-day context', async () => {
  for (let i = 1; i <= 5; i++) await fetch(`/api/trips/${trip.id}/events`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: `Stop ${i}`, category: 'other', place, plannedDate: '2027-06-13' }) });
  const ids = (await (await fetch(`/api/trips/${trip.id}/events?date=2027-06-13`)).json()).events.map(e => e.id);
  function TestMap({ events }) { return <p>Map order: {events.map(e => e.name).join(', ')}</p>; }
  const router = createMemoryRouter([{ path: '/trips/:tripId', element: <TripLayout />, children: [{ path: 'itinerary/:date', element: <ItineraryPage MapComponent={TestMap} /> }] }], { initialEntries: [`/trips/${trip.id}/itinerary/2027-06-13`] });
  render(<RouterProvider router={router} />);
  await screen.findByRole('button', { name: 'Move Stop 5 up' });
  // One arbitrary drag uses the same persisted reorder as the keyboard controls.
  const rows = screen.getByRole('list', { name: 'Planned stops' }).children;
  const transfer = { setData() {}, getData() { return ids[4]; } };
  fireEvent.dragStart(rows[4], { dataTransfer: transfer });
  fireEvent.drop(rows[1], { dataTransfer: transfer });
  await waitFor(async () => assert.deepEqual((await (await fetch(`/api/trips/${trip.id}/events?date=2027-06-13`)).json()).events.map(e => e.id), [ids[0], ids[4], ids[1], ids[2], ids[3]]));
  await screen.findByText('Map order: Stop 1, Stop 5, Stop 2, Stop 3, Stop 4');
  click('Change day for Stop 5');
  change('Planned day', 'unscheduled'); click('Move event');
  await screen.findByText('Map order: Stop 1, Stop 2, Stop 3, Stop 4');
  const add = screen.getByRole('link', { name: '+ Add event' });
  assert.match(add.getAttribute('href'), /date=2027-06-13/);
  await act(async () => router.navigate(`/trips/${trip.id}/itinerary/unscheduled`));
  await screen.findByText('Map order: Stop 5');
  assert.equal(screen.getByRole('list', { name: 'Planned stops' }).children.length, 1);
});


test('P5 route UI calculates explicitly, shows staleness and retains the saved plan on failure', async () => {
  for (let i = 1; i <= 2; i++) await fetch(`/api/trips/${trip.id}/events`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: `Route stop ${i}`, category: 'other', place, plannedDate: '2027-06-13' }) });
  const router = createMemoryRouter([{ path: '/trips/:tripId', element: <TripLayout />, children: [{ path: 'itinerary/:date', element: <ItineraryPage MapComponent={() => <p>Route map</p>} /> }] }], { initialEntries: [`/trips/${trip.id}/itinerary/2027-06-13`] });
  render(<RouterProvider router={router} />);
  await screen.findByText('No route calculated yet.');
  click('Update route');
  await screen.findByText('Route is up to date.');
  assert.ok(screen.getByText('7.4 km · 31 min driving'));
  click('Move Route stop 2 up');
  await screen.findByText('Stops changed. Update the route to match your plan.');
  await waitFor(() => assert.equal(screen.getByRole('button', { name: 'Update route' }).disabled, false));
  routeComputer = async stops => {
    await fetch(`/api/events/${stops[0].id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Changed during calculation' }) });
    return { distanceMeters: 1000, durationSeconds: 300, encodedPolyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' };
  };
  click('Update route');
  await screen.findByRole('button', { name: 'Retry route' });
  await screen.findByRole('button', { name: 'Move Changed during calculation down' });
  routeComputer = async () => { throw new HttpError(502, 'ROUTE_UNAVAILABLE', 'Route service unavailable.'); };
  // Route failures use the public error shape and retain the previous cache.
  click('Retry route');
  await screen.findByRole('button', { name: 'Retry route' });
  assert.ok(screen.getByText('7.4 km · 31 min driving'));
  assert.equal(await prisma.event.count({ where: { tripId: trip.id } }), 2);
});

function mapStub({ onCandidate, events = [] }) {
  return <><button onClick={() => onCandidate({ ...place, name: 'New stop' })}>Preview test place</button><p>Visible map stops: {events.map(e => e.name).join(', ')}</p></>;
}
function plannerRouter(initialEntries) {
  return createMemoryRouter([{ path: '/trips/:tripId', element: <TripLayout />, children: [
    { path: 'explore', element: <ExplorePage MapComponent={mapStub} /> },
    { path: 'itinerary/:date', element: <ItineraryPage MapComponent={mapStub} /> },
  ] }], { initialEntries });
}
async function addPlan(name, plannedDate = '2027-06-13', cost = 1000) {
  return (await (await fetch(`/api/trips/${trip.id}/events`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, category: 'other', place, plannedDate, estimatedCostCents: cost }) })).json()).event;
}

test('P6 history, details and travel-date actions really discard the active sidebar draft', async () => {
  const a = await addPlan('Saved A'), b = await addPlan('Saved B');
  const root = `/trips/${trip.id}/explore?date=2027-06-13&event=`;
  const router = plannerRouter([root + a.id, root + b.id]);
  render(<RouterProvider router={router} />);
  await screen.findByRole('button', { name: 'Save changes' });
  click('Preview test place'); change('Event name', 'Candidate draft');
  await act(async () => { router.navigate(-1); });
  await screen.findByRole('dialog', { name: 'Leave this draft?' });
  click('Keep editing'); assert.equal(screen.getByLabelText('Event name').value, 'Candidate draft');
  await act(async () => { router.navigate(-1); }); click('Discard draft');
  await waitFor(() => assert.equal(screen.getByLabelText('Event name').value, 'Saved A'));
  change('Event name', 'Old sidebar edits'); click('Open event details'); click('Discard draft');
  await screen.findByRole('dialog', { name: 'Event details' }); click('Close dialog');
  assert.equal(screen.getByLabelText('Event name').value, 'Saved A');
  change('Event name', 'Before date change'); click('Edit travel dates'); click('Keep editing');
  assert.equal(screen.getByLabelText('Event name').value, 'Before date change');
  click('Edit travel dates'); click('Discard draft');
  await screen.findByRole('dialog', { name: 'Travel dates' }); click('Cancel');
  assert.equal(screen.getByLabelText('Event name').value, 'Saved A');
  assert.equal((await prisma.event.findUniqueOrThrow({ where: { id: a.id } })).name, 'Saved A');
});

test('P6 dirty detail editing is protected from browser history navigation', async () => {
  const event = await addPlan('Saved event');
  const root = `/trips/${trip.id}/itinerary/2027-06-13`;
  const router = plannerRouter([root, `${root}?event=${event.id}`]);
  render(<RouterProvider router={router} />);
  await screen.findByRole('button', { name: 'Edit event' }); click('Edit event');
  change('Event name', 'Unsaved detail edit');
  await act(async () => { router.navigate(-1); });
  await screen.findByRole('dialog', { name: 'Leave this draft?' }); click('Keep editing');
  assert.equal(screen.getByLabelText('Event name').value, 'Unsaved detail edit');
  await act(async () => { router.navigate(-1); }); click('Discard draft');
  await waitFor(() => assert.equal(Boolean(screen.queryByRole('dialog')), false));
  assert.equal((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).name, 'Saved event');
});

test('P6 offline sorting retains the saved list instead of showing an empty day', async () => {
  await addPlan('Offline first'); await addPlan('Offline second');
  const router = plannerRouter([`/trips/${trip.id}/itinerary/2027-06-13`]);
  render(<RouterProvider router={router} />);
  await screen.findByRole('button', { name: 'Move Offline second up' });
  const connectedFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new TypeError('Offline'); };
    click('Move Offline second up');
    await screen.findByText(/The saved list is being reloaded/);
    await waitFor(() => assert.equal(screen.getAllByRole('alert').length >= 1, true));
    assert.equal(screen.getByRole('list', { name: 'Planned stops' }).children.length, 2);
    assert.ok(screen.getByText('Visible map stops: Offline first, Offline second'));
    assert.equal(Boolean(screen.queryByText('A little room for discovery.')), false);
  } finally { globalThis.fetch = connectedFetch; }
  assert.deepEqual((await (await fetch(`/api/trips/${trip.id}/events?date=2027-06-13`)).json()).events.map(e => e.name), ['Offline first', 'Offline second']);
});

test('P6 create/edit → itinerary → route → unschedule → shorten trip keeps actual expenses and memories', async () => {
  const visited = await addPlan('Visited plan', '2027-06-14');
  await prisma.event.update({ where: { id: visited.id }, data: {
    visit: { create: { status: 'VISITED', visitDate: new Date('2027-06-13'), actualCostCents: 1200, reflection: 'Actual memory' } },
    photos: { create: { mimeType: 'image/jpeg', byteSize: 3, data: Buffer.from([0xff, 0xd8, 0xff]), sortOrder: 0 } },
  } });
  let computations = 0;
  routeComputer = async () => { computations++; return { distanceMeters: 1000, durationSeconds: 300, encodedPolyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' }; };
  const router = plannerRouter([`/trips/${trip.id}/explore?date=2027-06-14&event=${visited.id}`]);
  render(<RouterProvider router={router} />);
  await screen.findByRole('button', { name: 'Save changes' });
  change('Event name', 'Reviewed visit'); change('Estimated cost · EUR', '20.25'); click('Save changes');
  await screen.findByRole('button', { name: '1. Reviewed visit' });
  fireEvent.click(screen.getByRole('link', { name: 'View itinerary →' }));
  await screen.findByRole('dialog', { name: 'Event details' }); click('Close dialog');
  fireEvent.click(screen.getByRole('link', { name: '+ Add event' }));
  await screen.findByRole('button', { name: 'Preview test place' }); click('Preview test place');
  change('Estimated cost · EUR', '0'); click('Save event');
  await screen.findByRole('button', { name: '2. New stop' });
  fireEvent.click(screen.getByRole('link', { name: 'View itinerary →' }));
  await screen.findByRole('dialog', { name: 'Event details' }); click('Close dialog');
  await screen.findByRole('button', { name: 'Update route' });
  assert.equal(computations, 0); click('Update route'); await screen.findByText('Route is up to date.');
  assert.equal(computations, 1);
  click('Change day for Reviewed visit'); change('Planned day', 'unscheduled'); click('Move event');
  await screen.findByText('Visible map stops: New stop');
  assert.equal(computations, 1);
  click('Edit travel dates'); change('End date', '2027-06-13'); click('Save travel dates');
  await waitFor(() => assert.match(router.state.location.pathname, /itinerary\/2027-06-12$/));
  await screen.findByRole('link', { name: 'Unscheduled (2)' });
  const expenses = (await (await fetch(`/api/trips/${trip.id}/expenses`)).json()).summary;
  assert.equal(expenses.estimatedTotalCents, 2025); assert.equal(expenses.recordedTotalCents, 1200);
  const memories = await (await fetch(`/api/trips/${trip.id}/memories`)).json();
  assert.equal(memories.summary.photoCount, 1); assert.equal(memories.memories[0].name, 'Reviewed visit');
  assert.equal(memories.memories[0].visitDate, '2027-06-13');
});
