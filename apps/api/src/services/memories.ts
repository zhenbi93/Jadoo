import { byVisitDateAndTime, journalOrder } from '../lib/journalOrder.js';
import { photoFileUrl } from '../lib/serialize.js';
import type { TripEventRecord } from '../lib/tripEvents.js';

/**
 * Builds the GET /trips/:tripId/memories response (docs/api.md, Memories).
 * @param date "all" for the whole trip, or a "YYYY-MM-DD" date.
 */
export function buildMemories(events: TripEventRecord[], tripDays: string[], date: string) {
  const visited = events.filter((event) => event.visit?.status === 'visited');

  const countByDate = new Map<string, number>();
  for (const event of visited) {
    const visitDate = event.visit!.visitDate;
    countByDate.set(visitDate, (countByDate.get(visitDate) ?? 0) + 1);
  }
  const dates = [...new Set([...tripDays, ...countByDate.keys()])]
    .sort()
    .map((day) => ({ date: day, memoryCount: countByDate.get(day) ?? 0 }));

  // For one day, a memory keeps its position in that day's Journal list, so markers match the Journal numbering.
  const numbered = date === 'all'
    ? [...visited].sort(byVisitDateAndTime).map((event, index) => ({ event, number: index + 1 }))
    : journalOrder(events, date)
      .map((event, index) => ({ event, number: index + 1 }))
      .filter(({ event }) => event.visit?.status === 'visited' && event.visit.visitDate === date);

  const memories = numbered.map(({ event, number }) => ({
    eventId: event.id,
    number,
    name: event.name,
    category: event.category,
    lat: event.lat,
    lng: event.lng,
    visitDate: event.visit!.visitDate,
    visitTime: event.visit!.visitTime,
    reflection: event.visit!.reflection,
    photoCount: event.photoCount,
    coverPhotoUrl: event.coverPhotoId && photoFileUrl(event.coverPhotoId),
  }));

  return {
    scope: date === 'all' ? 'trip' : 'day',
    date: date === 'all' ? null : date,
    summary: {
      visitedCount: memories.length,
      photoCount: memories.reduce((total, memory) => total + memory.photoCount, 0),
    },
    dates,
    memories,
  };
}
