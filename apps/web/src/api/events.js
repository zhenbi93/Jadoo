import { request } from './client.js';

/**
 * Event with its visit, expense items, and photo metadata. Each photo's `url` can be used as an image src.
 * @returns {Promise<{ event: object }>}
 */
export const getEvent = (eventId, signal) => request(`/events/${encodeURIComponent(eventId)}`, { signal });
