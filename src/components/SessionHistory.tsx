import { History } from 'lucide-react';
import type { CompletedSession, EntryType, HistoryFilter, TimeFormat } from '../types/session';
import { SessionCard } from './SessionCard';

const PERIODS: { value: HistoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
];

const TYPES: { value: EntryType | 'all'; label: string }[] = [
  { value: 'all', label: 'All types' },
  { value: 'live', label: 'Live' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'manual', label: 'Manual' },
];

interface SessionHistoryProps {
  sessions: CompletedSession[];
  period: HistoryFilter;
  type: EntryType | 'all';
  onPeriodChange: (p: HistoryFilter) => void;
  onTypeChange: (t: EntryType | 'all') => void;
  timeFormat: TimeFormat;
  onEdit: (s: CompletedSession) => void;
  onDelete: (s: CompletedSession) => void;
}

function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex min-h-11 shrink-0 items-center justify-center rounded-full px-4 text-label-md transition-colors duration-100 ${
        pressed
          ? 'bg-primary text-on-primary'
          : 'border border-outline-variant bg-surface-low text-on-surface-variant hover:bg-surface-high dark:bg-surface-high'
      }`}
    >
      {children}
    </button>
  );
}

export function SessionHistory({
  sessions,
  period,
  type,
  onPeriodChange,
  onTypeChange,
  timeFormat,
  onEdit,
  onDelete,
}: SessionHistoryProps) {
  return (
    <section aria-labelledby="history-heading" className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <History size={20} aria-hidden="true" className="text-primary" />
        <h2 id="history-heading" className="font-headline text-title-lg">
          Usage history
        </h2>
      </div>

      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter history by period">
        {PERIODS.map((p) => (
          <Chip key={p.value} pressed={period === p.value} onClick={() => onPeriodChange(p.value)}>
            {p.label}
          </Chip>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1 pb-1" role="group" aria-label="Filter history by entry type">
        {TYPES.map((t) => (
          <Chip key={t.value} pressed={type === t.value} onClick={() => onTypeChange(t.value)}>
            {t.label}
          </Chip>
        ))}
      </div>

      {sessions.length === 0 ? (
        <p className="rounded-lg border border-dashed border-outline-variant p-6 text-center text-body-md text-on-surface-variant">
          No sessions match these filters.
        </p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Completed sessions, newest first">
          {sessions.map((s) => (
            <SessionCard key={s.id} session={s} timeFormat={timeFormat} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </ul>
      )}
    </section>
  );
}
