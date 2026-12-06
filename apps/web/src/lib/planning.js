import { categoryLabels, isDateString, localToday } from './format.js';

export const isTripDate = (trip, date) => isDateString(date) && date >= trip.startDate && date <= trip.endDate;
export const defaultTripDay = (trip, today = localToday()) => isTripDate(trip, today) ? today : trip.startDate;

export function eventDraft({ event, place, date = 'unscheduled' } = {}) {
  return {
    name: event?.name ?? place?.name ?? '', category: event?.category ?? 'sightseeing',
    address: event?.place.address ?? place?.address ?? '', planningNote: event?.planningNote ?? '',
    plannedDate: event ? event.plannedDate ?? 'unscheduled' : date,
    estimatedCost: event?.estimatedCostCents == null ? '' : (event.estimatedCostCents / 100).toFixed(2),
  };
}

/** Convert decimal text without floating-point rounding or turning blank into zero. */
export function moneyToCents(text) {
  if (!text.trim()) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(text.trim())) return NaN;
  const [whole, fraction = ''] = text.trim().split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents <= 2_147_483_647 ? cents : NaN;
}

export function eventPayload(trip, draft, place) {
  const errors = {};
  const estimatedCostCents = moneyToCents(draft.estimatedCost);
  if (!draft.name.trim() || draft.name.trim().length > 200) errors.name = 'Enter a name of 1–200 characters.';
  if (!Object.hasOwn(categoryLabels, draft.category)) errors.category = 'Choose an event category.';
  if (!draft.address.trim()) errors['place.address'] = 'Enter an address or location description.';
  if (!place || !Number.isFinite(place.lat) || !Number.isFinite(place.lng)
    || Math.abs(place.lat) > 90 || Math.abs(place.lng) > 180) errors.place = 'Choose a location first.';
  if (Number.isNaN(estimatedCostCents)) errors.estimatedCostCents = 'Enter a non-negative amount with up to two decimals.';
  if (draft.planningNote.length > 2000) errors.planningNote = 'Use at most 2000 characters.';
  if (draft.plannedDate !== 'unscheduled' && !isTripDate(trip, draft.plannedDate)) errors.plannedDate = 'Choose a date within this trip.';
  return {
    errors,
    payload: {
      name: draft.name.trim(), category: draft.category,
      place: { name: place?.name ?? null, googlePlaceId: place?.googlePlaceId ?? null, address: draft.address.trim(), lat: place?.lat, lng: place?.lng },
      planningNote: draft.planningNote.trim() || null,
      estimatedCostCents, plannedDate: draft.plannedDate === 'unscheduled' ? null : draft.plannedDate,
    },
  };
}

export function travelDateErrors({ startDate, endDate }) {
  const errors = {};
  if (!isDateString(startDate)) errors.startDate = 'Choose a valid start date.';
  if (!isDateString(endDate)) errors.endDate = 'Choose a valid end date.';
  else if (!errors.startDate && endDate <= startDate) errors.endDate = 'End date must be later than the start date.';
  return errors;
}
