import { withQuery } from '../lib/url.js';
import { request } from './client.js';

const trip = (tripId) => `/trips/${encodeURIComponent(tripId)}`;

export const getTrips = ({ filter, today }, signal) => request(withQuery('/trips', { filter, today }), { signal });

export const createTrip = (body, signal) => request('/trips', { method: 'POST', body, signal });
export const deleteTrip = (id) => request(trip(id), { method: 'DELETE' });

/**
 * @param {{ today?: string }} [options] The viewer's local date, so status and dayNumber are correct.
 * @returns {Promise<{ trip: object }>}
 */
export const getTrip = (tripId, { today } = {}, signal) => request(withQuery(trip(tripId), { today }), { signal });

/** @param {{ today?: string, signal?: AbortSignal }} [options] */
export const updateTrip = (tripId, body, { today, signal } = {}) =>
  request(withQuery(trip(tripId), { today }), { method: 'PATCH', body, signal });
export const getDays = (tripId, { mode = 'driving' } = {}, signal) => request(withQuery(`${trip(tripId)}/days`, { mode }), { signal });

/**
 * Memory board (docs/api.md, Memories).
 * @param {{ date?: string }} [options] "YYYY-MM-DD", or "all" (default) for the whole trip.
 */
export const getMemories = (tripId, { date } = {}, signal) =>
  request(withQuery(`${trip(tripId)}/memories`, { date }), { signal });

/**
 * Expense overview (docs/api.md, Expenses).
 * @param {{ date?: string }} [options] "YYYY-MM-DD", or "all" (default) for the whole trip.
 */
export const getExpenses = (tripId, { date } = {}, signal) =>
  request(withQuery(`${trip(tripId)}/expenses`, { date }), { signal });
