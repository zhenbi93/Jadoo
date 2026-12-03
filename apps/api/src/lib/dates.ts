// Calendar dates travel as "YYYY-MM-DD". Prisma returns @db.Date columns as Date values at UTC midnight.

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

export const toDateString = (date: Date) => date.toISOString().slice(0, 10);

/** Returns the Date for a valid "YYYY-MM-DD" string, or null. */
export function parseDateString(value: string) {
  if (!DATE_PATTERN.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || toDateString(date) !== value ? null : date;
}

export const isDateString = (value: string) => parseDateString(value) !== null;

export const todayUtc = () => toDateString(new Date());

/** Whole days from `start` to `end`. */
export const daysBetween = (start: string, end: string) => Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS);

/** Every date from start to end, inclusive. */
export function datesInRange(start: string, end: string) {
  const dates: string[] = [];
  for (let time = Date.parse(start); time <= Date.parse(end); time += DAY_MS) {
    dates.push(toDateString(new Date(time)));
  }
  return dates;
}

export function tripStatus(start: string, end: string, today: string) {
  if (today < start) return 'upcoming';
  if (today > end) return 'completed';
  return 'in_progress';
}
