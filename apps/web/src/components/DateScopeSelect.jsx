import { formatLongDate } from '../lib/format.js';

/**
 * Picker for "Whole trip" or one day (Figma "13 June 2027 ▾").
 * @param {{ dates: string[], value: string, onChange: (value: string) => void, label: string }} props
 *   `value` is "all" or a "YYYY-MM-DD" date.
 */
export default function DateScopeSelect({ dates, value, onChange, label }) {
  return (
    <label className="relative block w-full sm:w-[207px]">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full cursor-pointer appearance-none rounded-[9px] border border-line bg-white pr-9 pl-4 text-center text-[13px] text-ink"
      >
        <option value="all">Whole trip</option>
        {dates.map((date) => (
          <option key={date} value={date}>{formatLongDate(date)}</option>
        ))}
      </select>
      <svg aria-hidden="true" viewBox="0 0 10 6" className="pointer-events-none absolute top-1/2 right-5 h-[6px] w-[10px] -translate-y-1/2 fill-ink">
        <path d="M0 0h10L5 6z" />
      </svg>
    </label>
  );
}
