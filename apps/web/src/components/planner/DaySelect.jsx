import { datesInRange, formatShortDate } from '../../lib/format.js';
import { inputStyle } from './Modal.jsx';

export default function DaySelect({ trip, value, onChange, disabled = false }) {
  return (
    <select aria-label="Planned day" className={inputStyle} value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
      <option value="unscheduled">Keep unscheduled</option>
      {datesInRange(trip.startDate, trip.endDate).map((date, index) => (
        <option key={date} value={date}>{formatShortDate(date)} · Day {index + 1}</option>
      ))}
    </select>
  );
}
