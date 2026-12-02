import { prisma } from '../db.js';
import { toDateString } from './dates.js';

export const lower = <T extends string>(value: T) => value.toLowerCase() as Lowercase<T>;

/** A trip event with its visit, flattened to plain values for the memory and expense calculations. */
export type TripEventRecord = {
  id: string;
  origin: 'planned' | 'unplanned';
  name: string;
  category: 'sightseeing' | 'food_drink' | 'activities' | 'other';
  lat: number;
  lng: number;
  estimatedCostCents: number | null;
  plannedDate: string | null;
  sortOrder: number;
  createdAt: Date;
  visit: {
    status: 'visited' | 'skipped';
    visitDate: string;
    visitTime: string | null;
    actualCostCents: number | null;
    reflection: string | null;
  } | null;
  photoCount: number;
  coverPhotoId: string | null;
};

export async function loadTripEvents(tripId: string): Promise<TripEventRecord[]> {
  const events = await prisma.event.findMany({
    where: { tripId },
    include: {
      visit: true,
      photos: { select: { id: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
    },
  });

  return events.map((event) => ({
    id: event.id,
    origin: lower(event.origin),
    name: event.name,
    category: lower(event.category),
    lat: event.lat,
    lng: event.lng,
    estimatedCostCents: event.estimatedCostCents,
    plannedDate: event.plannedDate && toDateString(event.plannedDate),
    sortOrder: event.sortOrder,
    createdAt: event.createdAt,
    visit: event.visit && {
      status: lower(event.visit.status),
      visitDate: toDateString(event.visit.visitDate),
      visitTime: event.visit.visitTime,
      actualCostCents: event.visit.actualCostCents,
      reflection: event.visit.reflection,
    },
    photoCount: event.photos.length,
    coverPhotoId: event.photos[0]?.id ?? null,
  }));
}
