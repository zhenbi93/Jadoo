import { Link } from 'react-router-dom';
import { formatMoney } from '../../lib/format.js';
import { paths } from '../../routes/paths.js';

function listNames(names) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

const journalLink = (tripId, item) => paths.journal(tripId, item.plannedDate ?? undefined, { event: item.eventId });

/** Notice for planned events without an actual cost (Figma 08). Missing costs are not counted as zero. */
export default function MissingCosts({ tripId, missing, currency }) {
  if (missing.length === 0) {
    return (
      <section className="rounded-[14px] bg-mint p-5 leading-[1.45]" aria-labelledby="missing-heading">
        <h3 id="missing-heading" className="font-serif text-[19px] font-bold">Every actual cost is recorded</h3>
        <p className="mt-3 text-[13px]">Recorded spending covers every planned event in this view.</p>
      </section>
    );
  }

  const single = missing.length === 1;
  return (
    <section className="rounded-[14px] bg-peach p-5 leading-[1.45]" aria-labelledby="missing-heading">
      <h3 id="missing-heading" className="font-serif text-[19px] font-bold">
        {single ? '1 actual cost is missing' : `${missing.length} actual costs are missing`}
      </h3>
      <p className="mt-3 max-w-[408px] text-[13px]">
        {`${listNames(missing.map((item) => item.name))} ${single ? 'has' : 'have'} no spending record yet. `}
        {`${single ? 'It is' : 'They are'} not counted as ${formatMoney(0, currency, { compact: true })}.`}
      </p>
      {single ? (
        <Link to={journalLink(tripId, missing[0])} className="mt-6 inline-block text-[13px] whitespace-pre text-rust">
          {'Add cost in journal  →'}
        </Link>
      ) : (
        <ul className="mt-4 space-y-1">
          {missing.map((item) => (
            <li key={item.eventId}>
              <Link to={journalLink(tripId, item)} className="text-[13px] whitespace-pre text-rust">{`Add cost for ${item.name}  →`}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
