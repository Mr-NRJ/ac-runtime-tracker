import { CalendarPlus, Snowflake } from 'lucide-react';
import { Button } from './ui/Button';

/** Shown in place of history when no completed sessions exist yet. */
export function EmptyState({ onAddManual }: { onAddManual: () => void }) {
  return (
    <section aria-labelledby="empty-heading">
      <article className="flex flex-col items-center gap-4 rounded-lg border border-outline-variant/50 bg-surface-lowest p-8 text-center shadow-card dark:border-outline-variant">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary-container text-secondary">
          <Snowflake size={44} strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-1">
          <h2 id="empty-heading" className="font-headline text-headline text-balance">
            No AC usage recorded yet
          </h2>
          <p className="text-body-md text-pretty text-on-surface-variant">
            Start the timer or add your first entry. Your records are stored only in this browser.
          </p>
        </div>
        <Button variant="secondary" fullWidth icon={<CalendarPlus size={20} aria-hidden="true" />} onClick={onAddManual}>
          Add Manual Entry
        </Button>
      </article>
    </section>
  );
}
