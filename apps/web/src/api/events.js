import { request } from './client.js';
import { withQuery } from '../lib/url.js';

const eventPath = (eventId) => `/events/${encodeURIComponent(eventId)}`;
const tripPath = (tripId) => `/trips/${encodeURIComponent(tripId)}`;

/**
 * Event with its visit, expense items, and photo metadata. Each photo's `url` can be used as an image src.
 * @returns {Promise<{ event: object }>}
 */
export const getEvent = (eventId, signal) => request(eventPath(eventId), { signal });
export const getEvents = (tripId, { date } = {}, signal) => request(withQuery(`${tripPath(tripId)}/events`, { date }), { signal });
export const createEvent = (tripId, body) => request(`${tripPath(tripId)}/events`, { method: 'POST', body });
export const updateEvent = (eventId, body) => request(eventPath(eventId), { method: 'PATCH', body });
export const deleteEvent = (eventId) => request(eventPath(eventId), { method: 'DELETE' });
export const reorderEvents = (tripId, date, eventIds) => request(`${tripPath(tripId)}/days/${encodeURIComponent(date)}/order`, {
  method: 'PUT', body: { eventIds },
});
