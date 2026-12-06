import { request } from './client.js';
import { withQuery } from '../lib/url.js';
const trip = id => `/trips/${encodeURIComponent(id)}`;
const event = id => `/events/${encodeURIComponent(id)}`;
const photo = id => `/photos/${encodeURIComponent(id)}`;
export const getJournal = (id, date, signal) => request(withQuery(`${trip(id)}/journal`, { date }), { signal });
export const getJournalDates = (id, signal) => request(`${trip(id)}/journal/dates`, { signal });
export const createVisit = (id, body) => request(`${trip(id)}/visits`, { method: 'POST', body });
export const saveVisit = (id, body) => request(`${event(id)}/visit`, { method: 'PUT', body });
export const resetVisit = id => request(`${event(id)}/visit`, { method: 'DELETE' });
export const updateUnplanned = (id, body) => request(`${event(id)}/unplanned-visit`, { method: 'PATCH', body });
export const deleteUnplanned = id => request(`${event(id)}/unplanned-visit`, { method: 'DELETE' });
export function uploadPhotos(id, files) {
  const body = new FormData();
  files.forEach(file => body.append('photos', file));
  return request(`${event(id)}/photos`, { method: 'POST', body });
}
export const updatePhoto = (id, body) => request(photo(id), { method: 'PATCH', body });
export const deletePhoto = id => request(photo(id), { method: 'DELETE' });
