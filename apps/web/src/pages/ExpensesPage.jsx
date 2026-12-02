import { useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { getExpenses } from '../api/trips.js';
import DateScopeSelect from '../components/DateScopeSelect.jsx';
import CategoryBars from '../components/expenses/CategoryBars.jsx';
import ExpenseTable from '../components/expenses/ExpenseTable.jsx';
import MissingCosts from '../components/expenses/MissingCosts.jsx';
import PageMessage, { InvalidDateMessage, RequestError } from '../components/PageMessage.jsx';
import {
  datesInRange, formatDateRange, formatLongDate, formatMoney, formatSignedMoney, isDateString, plural,
} from '../lib/format.js';
import { useApiData } from '../lib/useApiData.js';
import { paths } from '../routes/paths.js';

function SummaryCard({ label, value, caption, valueClass = 'text-ink', tone = 'bg-white' }) {
  return (
    <div className={`rounded-[13px] border border-line px-[19px] pt-[14px] pb-4 leading-[1.45] ${tone}`}>
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 font-serif text-[31px] font-bold ${valueClass}`}>{value}</p>
      <p className="mt-1 text-[11px] text-muted">{caption}</p>
    </div>
  );
}

function DifferenceCard({ differenceCents, currency }) {
  const value = formatSignedMoney(differenceCents, currency, { compact: true });
  if (differenceCents > 0) {
    return <SummaryCard label="Difference so far" value={value} caption="Above the estimated total" valueClass="text-rust" tone="bg-peach" />;
  }
  if (differenceCents < 0) {
    return <SummaryCard label="Difference so far" value={value} caption="Below the estimated total" valueClass="text-forest" tone="bg-mint" />;
  }
  return <SummaryCard label="Difference so far" value={value} caption="Matches the estimated total" />;
}

// Figma 08 · Expense overview. URL: ?date=YYYY-MM-DD (default: whole trip).
export default function ExpensesPage() {
  const { tripId } = useParams();
  const { trip } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const date = searchParams.get('date') ?? 'all';

  const validDate = date === 'all' || isDateString(date);

  const request = useApiData(
    (signal) => (validDate ? getExpenses(tripId, { date }, signal) : Promise.resolve(null)),
    [tripId, date],
  );
  const { status, error } = request;
  // While switching to an invalid date, the hook still holds the previous date's data for a moment.
  const data = validDate ? request.data : null;
  const currency = data?.currency ?? trip.currency;
  const scopeLabel = date === 'all' || !validDate
    ? `Whole trip, ${formatDateRange(trip.startDate, trip.endDate)}`
    : formatLongDate(date);

  return (
    <section className="pt-[27px]" aria-labelledby="expenses-heading">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="expenses-heading" className="font-serif text-[27px] leading-[1.45] font-bold">A little clarity for every euro.</h2>
          <p className="mt-1 text-[13px] whitespace-pre-wrap text-muted">
            {`${scopeLabel}  ·  All costs in ${currency}  ·  Personal spending`}
          </p>
        </div>
        <DateScopeSelect
          label="Show expenses for"
          dates={datesInRange(trip.startDate, trip.endDate)}
          value={date}
          onChange={(value) => setSearchParams(value === 'all' ? {} : { date: value })}
        />
      </div>

      <div className="mt-[25px]">
        {!validDate && <InvalidDateMessage backTo={paths.expenses(tripId)} />}
        {status === 'error' && <RequestError error={error} />}
        {validDate && status === 'loading' && !data && <PageMessage title="Loading expenses…" />}
        {data && data.rows.length === 0 && (
          <PageMessage title={date === 'all' ? 'No events yet' : 'Nothing planned or recorded for this day'}>
            Estimated and actual costs appear here once you plan events or record visits.
          </PageMessage>
        )}
        {data && data.rows.length > 0 && (
          <div className="flex flex-col gap-5">
            <div className="grid gap-6 md:grid-cols-3">
              <SummaryCard
                label="Estimated total"
                value={formatMoney(data.summary.estimatedTotalCents, currency, { compact: true })}
                caption={`Across ${plural(data.summary.plannedEventCount, 'planned event')}`}
              />
              <SummaryCard
                label="Recorded spending"
                value={formatMoney(data.summary.recordedTotalCents, currency, { compact: true })}
                valueClass="text-ocean"
                caption={`${data.summary.recordedEventCount} of ${plural(data.summary.eventCount, 'event')} ${data.summary.eventCount === 1 ? 'has' : 'have'} actual costs`}
              />
              <DifferenceCard differenceCents={data.summary.differenceCents} currency={currency} />
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,872fr)_minmax(0,448fr)]">
              <CategoryBars byCategory={data.byCategory} rows={data.rows} currency={currency} />
              <MissingCosts tripId={tripId} missing={data.missing} currency={currency} />
            </div>

            <ExpenseTable tripId={tripId} rows={data.rows} currency={currency} />
          </div>
        )}
      </div>
    </section>
  );
}
