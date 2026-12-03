// Display formatting for money, dates, and labels. Dates from the API are "YYYY-MM-DD" calendar dates.

const toUtcDate = (value) => new Date(`${value}T00:00:00Z`);

const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** "13 June 2027" */
export const formatLongDate = (value) => longDate.format(toUtcDate(value));

/** "13 Jun" */
export const formatShortDate = (value) => shortDate.format(toUtcDate(value));

/** "12–16 June 2027" within one month, otherwise "28 June – 2 July 2027". */
export function formatDateRange(start, end) {
  if (start.slice(0, 7) === end.slice(0, 7) && start !== end) {
    return `${Number(start.slice(8))}–${formatLongDate(end)}`;
  }
  return longDate.formatRange(toUtcDate(start), toUtcDate(end));
}

/** "13 Jun · 09:00", or "13 Jun" without a time. */
export const formatShortDateTime = (date, time) => (time ? `${formatShortDate(date)} · ${time}` : formatShortDate(date));

/** True for a real calendar date written as "YYYY-MM-DD", for example to check a date from the URL. */
export function isDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = toUtcDate(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Every date from start to end, inclusive, as "YYYY-MM-DD". */
export function datesInRange(start, end) {
  const dates = [];
  for (let time = Date.parse(start); time <= Date.parse(end); time += 86_400_000) {
    dates.push(new Date(time).toISOString().slice(0, 10));
  }
  return dates;
}

/** The viewer's local date as "YYYY-MM-DD". */
export function localToday() {
  const now = new Date();
  const pad = (part) => String(part).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const moneyFormats = new Map();
function moneyFormat(currency, fractionDigits) {
  const key = `${currency}:${fractionDigits}`;
  if (!moneyFormats.has(key)) {
    moneyFormats.set(key, new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }));
  }
  return moneyFormats.get(key);
}

/**
 * "€18.00". With `compact`, whole amounts drop the cents: "€48".
 * @param {number} cents
 */
export function formatMoney(cents, currency, { compact = false } = {}) {
  const fractionDigits = compact && cents % 100 === 0 ? 0 : 2;
  return moneyFormat(currency, fractionDigits).format(cents / 100);
}

/** "+€7", "−€3", or "€0". */
export function formatSignedMoney(cents, currency, options) {
  if (cents === 0) return formatMoney(0, currency, options);
  return `${cents > 0 ? '+' : '−'}${formatMoney(Math.abs(cents), currency, options)}`;
}

export const categoryLabels = {
  sightseeing: 'Sightseeing',
  food_drink: 'Food & drink',
  activities: 'Activities',
  other: 'Other',
};

export const statusLabels = {
  planned: 'Planned',
  visited: 'Visited',
  skipped: 'Skipped',
};

/** "01" */
export const padNumber = (value) => String(value).padStart(2, '0');

/** "1 photo", "3 photos" */
export const plural = (count, singular, pluralForm = `${singular}s`) => `${count} ${count === 1 ? singular : pluralForm}`;
