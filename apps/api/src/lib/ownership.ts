// Loads a resource only if it belongs to the user. A missing resource and someone else's resource
// both return 404, so the API never reveals whether an id exists.
import { prisma } from '../db.js';
import type { Prisma } from '@prisma/client';
import { notFound } from './errors.js';
import { photoMetaSelect } from './serialize.js';
import { tripCoverMetadata } from './tripCover.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID_PATTERN.test(value);

export async function getOwnedTrip(userId: string, tripId: unknown, db: Pick<Prisma.TransactionClient, 'trip'> = prisma) {
  const trip = isUuid(tripId) && await db.trip.findFirst({
    where: { id: tripId, userId },
    include: tripCoverMetadata,
  });
  if (!trip) throw notFound('Trip not found.');
  return trip;
}

/** The event with its visit, expense items, and photo metadata. */
export async function getOwnedEventDetail(userId: string, eventId: unknown) {
  const event = isUuid(eventId) && await prisma.event.findFirst({
    where: { id: eventId, trip: { userId } },
    include: {
      visit: { include: { expenseItems: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } } },
      photos: { select: photoMetaSelect, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
    },
  });
  if (!event) throw notFound('Event not found.');
  return event;
}

/** The photo including its image bytes. */
export async function getOwnedPhoto(userId: string, photoId: unknown) {
  const photo = isUuid(photoId) && await prisma.photo.findFirst({
    where: { id: photoId, event: { trip: { userId } } },
  });
  if (!photo) throw notFound('Photo not found.');
  return photo;
}
