import { categoryLabels, formatMoney } from '../../lib/format.js';

/**
 * "By event type" (Figma 08): estimated (orange) and recorded (blue) bars per category,
 * scaled to the largest amount. Categories without any events in view are left out.
 */
export default function CategoryBars({ byCategory, rows, currency }) {
  const shown = byCategory.filter(({ category }) => rows.some((row) => row.category === category));
  const largest = Math.max(1, ...shown.flatMap((item) => [item.estimatedCents, item.recordedCents ?? 0]));
  const width = (cents) => `${(cents / largest) * 100}%`;

  return (
    <section className="rounded-[14px] border border-line bg-white px-[19px] pt-4 pb-5" aria-labelledby="by-type-heading">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
        <h3 id="by-type-heading" className="flex-1 font-serif text-xl leading-[1.45] font-bold">By event type</h3>
        <p className="flex items-center gap-2 text-[10px] text-muted">
          <span className="size-3 rounded-[3px] bg-brand" aria-hidden="true" /> Estimated
        </p>
        <p className="flex items-center gap-2 text-[10px] text-muted md:mr-[30px]">
          <span className="size-3 rounded-[3px] bg-ocean" aria-hidden="true" /> Recorded
        </p>
      </div>

      <dl className="mt-4 space-y-[18px]">
        {shown.map(({ category, estimatedCents, recordedCents }) => (
          <div key={category} className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-x-3 sm:grid-cols-[165px_minmax(0,1fr)_240px]">
            <dt className="text-xs text-ink">{categoryLabels[category]}</dt>
            <dd className="flex flex-col gap-[6px]" aria-hidden="true">
              <span className="h-2 rounded bg-brand" style={{ width: width(estimatedCents) }} />
              <span className="h-2 rounded bg-ocean" style={{ width: width(recordedCents ?? 0) }} />
            </dd>
            <dd className="col-start-2 text-[11px] text-muted sm:col-start-3 sm:pl-3">
              {`${formatMoney(estimatedCents, currency, { compact: true })} est. / `}
              {recordedCents === null ? 'Not recorded' : `${formatMoney(recordedCents, currency, { compact: true })} actual`}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
