import type { RuntimeTotals } from '../types/session';
import { formatHoursMinutes } from '../utils/duration';

const TILES: { key: keyof RuntimeTotals; label: string }[] = [
  { key: 'todayMs', label: 'Today' },
  { key: 'weekMs', label: 'This week' },
  { key: 'monthMs', label: 'This month' },
  { key: 'allTimeMs', label: 'All time' },
];

export function RuntimeSummary({ totals }: { totals: RuntimeTotals }) {
  return (
    <section aria-labelledby="summary-heading">
      <h2 id="summary-heading" className="mb-2 font-headline text-title-lg">
        Usage summary
      </h2>
      <dl className="grid grid-cols-2 gap-2">
        {TILES.map(({ key, label }) => (
          <div
            key={key}
            className="flex flex-col gap-1 rounded-lg border border-outline-variant/50 bg-surface-lowest p-4 shadow-card dark:border-outline-variant"
          >
            <dt className="text-label-md text-on-surface-variant">{label}</dt>
            <dd
              className={`font-headline text-title-lg tabular-nums ${key === 'allTimeMs' ? 'text-primary' : ''}`}
              data-testid={`total-${key}`}
            >
              {formatHoursMinutes(totals[key])}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-label-md text-on-surface-variant">
        Totals include completed sessions only. Sessions that cross midnight are split between days.
      </p>
    </section>
  );
}
