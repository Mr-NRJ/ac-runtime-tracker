import { Pencil, Trash2 } from 'lucide-react';
import { isSameDay } from 'date-fns';
import type { CompletedSession, EntryType, TimeFormat } from '../types/session';
import { formatHoursMinutes } from '../utils/duration';
import { formatDate, formatDateTime, formatTime } from '../utils/dateFormatting';
import { IconButton } from './ui/Button';

export const ENTRY_TYPE_LABEL: Record<EntryType, string> = {
  live: 'Live',
  scheduled: 'Scheduled',
  manual: 'Manual',
};

const BADGE: Record<EntryType, string> = {
  live: 'bg-primary-container text-on-primary-container',
  scheduled: 'bg-secondary-container text-on-secondary-container',
  manual: 'bg-tertiary-container text-on-tertiary-container',
};

interface SessionCardProps {
  session: CompletedSession;
  timeFormat: TimeFormat;
  onEdit: (s: CompletedSession) => void;
  onDelete: (s: CompletedSession) => void;
}

export function SessionCard({ session, timeFormat, onEdit, onDelete }: SessionCardProps) {
  const start = new Date(session.startTime);
  const end = new Date(session.endTime);
  const sameDay = isSameDay(start, end);
  const dateLabel = formatDate(start);
  const duration = formatHoursMinutes(session.durationMs);

  return (
    <li>
      <article
        aria-label={`${ENTRY_TYPE_LABEL[session.entryType]} session on ${dateLabel}, ${duration}`}
        className="flex flex-col gap-2 rounded-lg border border-outline-variant/50 bg-surface-lowest p-4 shadow-card dark:border-outline-variant"
      >
        <header className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-title-md">
              <time dateTime={session.startTime}>{dateLabel}</time>
            </h3>
            <p className="font-mono text-mono-md text-on-surface-variant tabular-nums">
              <span className="sr-only">Start </span>
              {formatTime(start, timeFormat)}
              <span aria-hidden="true"> – </span>
              <span className="sr-only"> End </span>
              {sameDay ? formatTime(end, timeFormat) : formatDateTime(end, timeFormat)}
            </p>
          </div>
          <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-1 text-label-md ${BADGE[session.entryType]}`}>
            {ENTRY_TYPE_LABEL[session.entryType]}
          </span>
        </header>
        {session.note && <p className="text-body-md break-words text-on-surface-variant">{session.note}</p>}
        <footer className="flex items-center justify-between border-t border-outline-variant/40 pt-1 dark:border-outline-variant">
          <span className="text-title-md text-primary tabular-nums">
            <span className="sr-only">Duration </span>
            {duration}
          </span>
          <div className="flex items-center gap-1">
            <IconButton label={`Edit session on ${dateLabel}`} onClick={() => onEdit(session)}>
              <Pencil size={18} aria-hidden="true" />
            </IconButton>
            <IconButton label={`Delete session on ${dateLabel}`} tone="danger" onClick={() => onDelete(session)}>
              <Trash2 size={18} aria-hidden="true" />
            </IconButton>
          </div>
        </footer>
      </article>
    </li>
  );
}
