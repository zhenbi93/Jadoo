import { request } from './client.js';
const path = (tripId, date) => `/trips/${encodeURIComponent(tripId)}/days/${encodeURIComponent(date)}/route`;
export const getRoute = (tripId, date, signal) => request(path(tripId, date), { signal });
export const calculateRoute = (tripId, date) => request(path(tripId, date), { method: 'POST', body: { mode: 'driving' } });
