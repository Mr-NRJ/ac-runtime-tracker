import { CalendarPlus, Pencil, Power } from 'lucide-react';
import type { ACSession, TimeFormat } from '../types/session';
import { formatHMS, formatHoursMinutes, formatSpokenDuration, MS_PER_MINUTE } from '../utils/duration';
import { formatDateTime } from '../utils/dateFormatting';
import { Button } from './ui/Button';
import { InfoTooltip } from './ui/InfoTooltip';

interface CurrentStatusCardProps {
  active: ACSession | null;
  elapsedMs: number;
  totalMs: number;
  timeFormat: TimeFormat;
  onStart: () => void;
  onStop: () => void;
  onEditActive: () => void;
  onAddManual: () => void;
}

export const SCHEDULE_LIMITATION_TEXT =
  'Browsers cannot run timers while this app is closed. If the scheduled time passes while it is closed, the session is saved as ending at the scheduled time the next time you open the app — not at the time you reopen it. This app does not switch your AC off.';

export function CurrentStatusCard({
  active,
  elapsedMs,
  totalMs,
  timeFormat,
  onStart,
  onStop,
  onEditActive,
  onAddManual,
}: CurrentStatusCardProps) {
  const running = active !== null;
  // Announce elapsed time to screen readers once a minute, not every second.
  const spokenMinute = Math.floor(elapsedMs / MS_PER_MINUTE) * MS_PER_MINUTE;

  return (
    <section aria-labelledby="status-heading">
      <article className="flex flex-col gap-4 rounded-lg border border-outline-variant/50 bg-surface-lowest p-6 shadow-card dark:border-outline-variant">
        <h2 id="status-heading" className="sr-only">
          AC status
        </h2>
        <div className="flex items-center justify-between gap-2">
          <p
            className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-label-md ${
              running
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-low text-on-surface-variant dark:bg-surface-high'
            }`}
          >
            <Power size={16} aria-hidden="true" />
            {running ? 'AC is Running' : 'AC is Off'}
          </p>
        </div>

        <div className="flex flex-col gap-1">
          <p className="text-label-md text-on-surface-variant">Total AC Runtime</p>
          <p className="font-headline text-display tabular-nums" data-testid="total-runtime">
            {formatHoursMinutes(totalMs)}
          </p>
        </div>

        {active && (
          <div className="flex flex-col gap-2 rounded-md border border-secondary/20 bg-secondary-container/50 p-4 dark:border-secondary/30 dark:bg-secondary-container/30">
            <div className="flex items-center justify-between gap-2">
              <span className="text-label-md text-on-secondary-container">Current session</span>
              <span
                role="timer"
                aria-label="Elapsed time"
                className="font-mono text-mono-lg text-secondary tabular-nums"
                data-testid="live-timer"
              >
                {formatHMS(elapsedMs)}
              </span>
            </div>
            <span className="sr-only" aria-live="polite">
              AC running for {formatSpokenDuration(spokenMinute)}
            </span>
            <dl className="grid grid-cols-1 gap-1 border-t border-secondary/15 pt-1 dark:border-secondary/20">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-label-md text-on-surface-variant">Started</dt>
                <dd className="font-mono text-mono-md whitespace-nowrap tabular-nums">
                  {formatDateTime(active.startTime, timeFormat)}
                </dd>
              </div>
              {active.scheduledEndTime && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-1 text-label-md text-on-surface-variant">
                    Scheduled stop
                    <InfoTooltip label="How scheduled stop works">{SCHEDULE_LIMITATION_TEXT}</InfoTooltip>
                  </dt>
                  <dd className="font-mono text-mono-md whitespace-nowrap text-secondary tabular-nums" data-testid="scheduled-stop">
                    {formatDateTime(active.scheduledEndTime, timeFormat)}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 pt-1">
          {running ? (
            <>
              <Button variant="destructive" icon={<Power size={20} aria-hidden="true" />} onClick={onStop}>
                Stop AC
              </Button>
              <Button variant="secondary" icon={<Pencil size={18} aria-hidden="true" />} onClick={onEditActive}>
                Edit Session
              </Button>
            </>
          ) : (
            <>
              <Button icon={<Power size={20} aria-hidden="true" />} onClick={onStart}>
                Start AC
              </Button>
              <Button variant="secondary" icon={<CalendarPlus size={20} aria-hidden="true" />} onClick={onAddManual}>
                Add Manual Entry
              </Button>
            </>
          )}
        </div>
      </article>
    </section>
  );
}
