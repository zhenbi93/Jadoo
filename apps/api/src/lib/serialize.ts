// Converts database records to the JSON shapes in docs/api.md ("Shared objects").
import type { Event, ExpenseItem, Photo, Prisma, Trip, User, Visit } from '@prisma/client';
import { daysBetween, toDateString, tripStatus } from './dates.js';
import { lower } from './tripEvents.js';

export const photoFileUrl = (photoId: string) => `/api/photos/${photoId}/file`;

/** Photo columns without the image bytes. Use it for every query that does not serve the file. */
export const photoMetaSelect = {
  id: true,
  eventId: true,
  mimeType: true,
  byteSize: true,
  caption: true,
  sortOrder: true,
  createdAt: true,
} satisfies Prisma.PhotoSelect;

type PhotoMeta = Pick<Photo, keyof typeof photoMetaSelect>;

export const toUser = (user: User) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt.toISOString(),
});

type TripWithCover = Trip & { cover: { updatedAt: Date } | null };

export function toTripSummary(trip: TripWithCover, { today, coverPhotoId }: { today: string; coverPhotoId?: string }) {
  const startDate = toDateString(trip.startDate);
  const endDate = toDateString(trip.endDate);
  const status = tripStatus(startDate, endDate, today);

  return {
    id: trip.id,
    name: trip.name,
    city: trip.city,
    region: trip.region,
    countryCode: trip.countryCode,
    countryName: trip.countryName,
    destination: `${trip.city}, ${trip.countryName}`,
    startDate,
    endDate,
    totalDays: daysBetween(startDate, endDate) + 1,
    status,
    dayNumber: status === 'in_progress' ? daysBetween(startDate, today) + 1 : null,
    coverPhotoUrl: coverPhotoId ? photoFileUrl(coverPhotoId) : null,
    customCoverUrl: trip.cover ? `/api/trips/${trip.id}/cover?v=${trip.cover.updatedAt.getTime()}` : null,
  };
}

export function toTrip(trip: TripWithCover, options: Parameters<typeof toTripSummary>[1]) {
  return {
    ...toTripSummary(trip, options),
    lat: trip.lat,
    lng: trip.lng,
    currency: trip.currency,
    createdAt: trip.createdAt.toISOString(),
    updatedAt: trip.updatedAt.toISOString(),
  };
}

export const toPhotoMeta = (photo: PhotoMeta) => ({
  id: photo.id,
  eventId: photo.eventId,
  url: photoFileUrl(photo.id),
  mimeType: photo.mimeType,
  byteSize: photo.byteSize,
  caption: photo.caption,
  sortOrder: photo.sortOrder,
  createdAt: photo.createdAt.toISOString(),
});

const toExpenseItem = (item: ExpenseItem) => ({
  id: item.id,
  label: item.label,
  quantity: item.quantity,
  unitAmountCents: item.unitAmountCents,
  totalCents: item.quantity * item.unitAmountCents,
});

function toVisit(visit: Visit, expenseItems?: ExpenseItem[]) {
  return {
    status: lower(visit.status),
    visitDate: toDateString(visit.visitDate),
    visitTime: visit.visitTime,
    actualCostCents: visit.actualCostCents,
    reflection: visit.reflection,
    ...(expenseItems && { expenseItems: expenseItems.map(toExpenseItem) }),
  };
}

export function toEvent(event: Event & { visit: Visit | null }, photoCount: number) {
  return {
    id: event.id,
    tripId: event.tripId,
    origin: lower(event.origin),
    name: event.name,
    category: lower(event.category),
    place: {
      name: event.placeName,
      address: event.address,
      lat: event.lat,
      lng: event.lng,
      googlePlaceId: event.googlePlaceId,
    },
    planningNote: event.planningNote,
    estimatedCostCents: event.estimatedCostCents,
    plannedDate: event.plannedDate && toDateString(event.plannedDate),
    sortOrder: event.sortOrder,
    status: event.visit ? lower(event.visit.status) : 'planned',
    visit: event.visit && toVisit(event.visit),
    photoCount,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export function toEventDetail(
  event: Event & { visit: (Visit & { expenseItems: ExpenseItem[] }) | null; photos: PhotoMeta[] },
) {
  return {
    ...toEvent(event, event.photos.length),
    visit: event.visit && toVisit(event.visit, event.visit.expenseItems),
    photos: event.photos.map(toPhotoMeta),
  };
}
