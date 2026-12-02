import { Link } from 'react-router-dom';
import { categoryLabels, formatMoney } from '../../lib/format.js';
import { paths } from '../../routes/paths.js';

function statusText(row) {
  if (row.status === 'skipped') return 'Skipped · zero spend';
  if (row.status === 'visited') return row.origin === 'unplanned' ? 'Visited · unplanned' : 'Visited';
  return 'Planned';
}

function estimatedText(row, currency) {
  if (row.origin === 'unplanned') return '— Unplanned';
  return row.estimatedCents === null ? 'Not set' : formatMoney(row.estimatedCents, currency);
}

/** Expense records table (Figma 08). */
export default function ExpenseTable({ tripId, rows, currency }) {
  return (
    <section className="overflow-x-auto rounded-[14px] border border-line bg-white px-[19px] pt-[14px] pb-2" aria-label="Expense records">
      <table className="w-full min-w-[720px] table-fixed border-collapse text-left">
        <colgroup>
          <col className="w-[34%]" />
          <col className="w-[19.5%]" />
          <col className="w-[15.7%]" />
          <col className="w-[14.6%]" />
          <col />
        </colgroup>
        <thead>
          <tr className="border-b border-line text-[11px] text-muted">
            <th scope="col" className="pb-[9px] font-normal">Event</th>
            <th scope="col" className="pb-[9px] font-normal">Type</th>
            <th scope="col" className="pb-[9px] font-normal">Estimated</th>
            <th scope="col" className="pb-[9px] font-normal">Actual</th>
            <th scope="col" className="pb-[9px] font-normal">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.eventId} className="border-b border-line text-xs last:border-b-0">
              <td className="truncate py-[7px] pr-4">
                <Link to={paths.event(tripId, row.eventId)} className="hover:underline">{row.name}</Link>
              </td>
              <td className="py-[7px] text-muted">{categoryLabels[row.category]}</td>
              <td className="py-[7px]">{estimatedText(row, currency)}</td>
              <td className={`py-[7px] ${row.actualCents === null ? 'text-rust' : ''}`}>
                {row.actualCents === null ? 'Not recorded' : formatMoney(row.actualCents, currency)}
              </td>
              <td className="py-[7px] text-[11px] text-muted">{statusText(row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
