import { useEffect, useMemo, useRef, useState } from 'react';
import { Power } from 'lucide-react';
import type { CompletedSession, EntryType, HistoryFilter } from './types/session';
import { AppDataProvider, useAppData } from './hooks/useAppData';
import { useCurrentTime } from './hooks/useCurrentTime';
import { useActiveSession } from './hooks/useActiveSession';
import { useSessions } from './hooks/useSessions';
import { useTheme } from './hooks/useTheme';
import { ToastProvider, useToast } from './components/ui/Toast';
import { Button } from './components/ui/Button';
import { AppHeader } from './components/AppHeader';
import { Banner } from './components/Banner';
import { CurrentStatusCard } from './components/CurrentStatusCard';
import { RuntimeSummary } from './components/RuntimeSummary';
import { SessionHistory } from './components/SessionHistory';
import { EmptyState } from './components/EmptyState';
import { StartSessionModal } from './components/StartSessionModal';
import { StopSessionModal } from './components/StopSessionModal';
import { ManualEntryForm } from './components/ManualEntryForm';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DataManagement } from './components/DataManagement';
import { completedSessions, filterHistory } from './utils/sessionCalculations';
import { formatHoursMinutes } from './utils/duration';
import { formatDateTime } from './utils/dateFormatting';

type OpenSheet =
  | { kind: 'start' }
  | { kind: 'editActive' }
  | { kind: 'stop' }
  | { kind: 'manual' }
  | { kind: 'edit'; session: CompletedSession }
  | { kind: 'settings' }
  | null;

function Dashboard() {
  const now = useCurrentTime();
  const toast = useToast();
  const { loadError, saveFailed, finalizedOnLoad } = useAppData();
  const {
    data,
    preferences,
    totals,
    weekStartsOn,
    overlapsFor,
    addManual,
    editSession,
    deleteSession,
    restoreSession,
    replaceAll,
    clearAll,
    setPreferences,
  } = useSessions(now);
  const { timeFormat } = preferences;

  const { active, elapsedMs, start, stop, update } = useActiveSession(now, {
    onScheduledStop: (s) =>
      toast(`Scheduled stop reached. Saved ${formatHoursMinutes(s.durationMs ?? 0)}.`),
  });
  const isDark = useTheme(preferences.theme);

  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [pendingDelete, setPendingDelete] = useState<CompletedSession | null>(null);
  const [period, setPeriod] = useState<HistoryFilter>('all');
  const [type, setType] = useState<EntryType | 'all'>('all');
  const [showActiveWarning, setShowActiveWarning] = useState(false);
  const [loadErrorDismissed, setLoadErrorDismissed] = useState(false);

  // Tell the user once if a scheduled session ended while the app was closed.
  const announcedLoad = useRef(false);
  useEffect(() => {
    if (finalizedOnLoad && !announcedLoad.current) {
      announcedLoad.current = true;
      toast(
        `A scheduled session ended at ${formatDateTime(finalizedOnLoad.endTime ?? '', timeFormat)} while the app was closed and has been saved.`,
        { durationMs: 8000 },
      );
    }
  }, [finalizedOnLoad, timeFormat, toast]);

  // If the session ends underneath an open stop/edit sheet (scheduled stop, other tab), close it.
  useEffect(() => {
    if (!active && (sheet?.kind === 'stop' || sheet?.kind === 'editActive')) setSheet(null);
  }, [active, sheet]);

  const minuteKey = Math.floor(now.getTime() / 60_000);
  const history = useMemo(
    () => filterHistory(data.sessions, period, type, new Date(minuteKey * 60_000), weekStartsOn),
    [data.sessions, period, type, minuteKey, weekStartsOn],
  );
  const hasAnyHistory = completedSessions(data.sessions).length > 0;

  const close = () => setSheet(null);
  const openStart = () => {
    if (active) {
      setShowActiveWarning(true);
      return;
    }
    setSheet({ kind: 'start' });
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col pb-28">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary"
      >
        Skip to content
      </a>
      <AppHeader
        now={now}
        timeFormat={timeFormat}
        isDark={isDark}
        onToggleTheme={() => setPreferences({ theme: isDark ? 'light' : 'dark' })}
        onOpenSettings={() => setSheet({ kind: 'settings' })}
      />

      <main id="main" className="flex flex-1 flex-col gap-6 px-4 py-4">
        {loadError === 'unavailable' && (
          <Banner>
            This browser is blocking local storage (for example in private mode). Sessions will be lost when you close the
            app.
          </Banner>
        )}
        {loadError === 'corrupt' && !loadErrorDismissed && (
          <Banner onDismiss={() => setLoadErrorDismissed(true)}>
            Saved data could not be read, so the app started empty. The unreadable data was kept as a backup in this
            browser’s storage.
          </Banner>
        )}
        {saveFailed && loadError !== 'unavailable' && (
          <Banner>Your latest change could not be saved to this browser. Storage may be full or disabled.</Banner>
        )}
        {showActiveWarning && (
          <Banner onDismiss={() => setShowActiveWarning(false)}>
            An AC session is already running. Stop it before starting a new one.
          </Banner>
        )}

        <CurrentStatusCard
          active={active}
          elapsedMs={elapsedMs}
          totalMs={totals.allTimeMs}
          timeFormat={timeFormat}
          onStart={openStart}
          onStop={() => setSheet({ kind: 'stop' })}
          onEditActive={() => setSheet({ kind: 'editActive' })}
          onAddManual={() => setSheet({ kind: 'manual' })}
        />

        <RuntimeSummary totals={totals} />

        {hasAnyHistory ? (
          <SessionHistory
            sessions={history}
            period={period}
            type={type}
            onPeriodChange={setPeriod}
            onTypeChange={setType}
            timeFormat={timeFormat}
            onEdit={(session) => setSheet({ kind: 'edit', session })}
            onDelete={setPendingDelete}
          />
        ) : (
          <EmptyState onAddManual={() => setSheet({ kind: 'manual' })} />
        )}
      </main>

      {/* Sticky one-tap AC control, as in the design. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-outline-variant/50 bg-surface-lowest/95 pb-[max(8px,env(safe-area-inset-bottom))] dark:bg-surface-container/95">
        <div className="mx-auto max-w-[480px] px-4 pt-2">
          {active ? (
            <Button
              variant="destructive"
              fullWidth
              icon={<Power size={20} aria-hidden="true" />}
              onClick={() => setSheet({ kind: 'stop' })}
            >
              Stop AC
            </Button>
          ) : (
            <Button fullWidth icon={<Power size={20} aria-hidden="true" />} onClick={openStart}>
              Start AC
            </Button>
          )}
        </div>
      </div>

      <StartSessionModal
        open={sheet?.kind === 'start' || (sheet?.kind === 'editActive' && active !== null)}
        editing={sheet?.kind === 'editActive' ? active : null}
        timeFormat={timeFormat}
        onClose={close}
        findOverlaps={overlapsFor}
        onSubmit={(startAt, scheduledEnd) => {
          if (sheet?.kind === 'editActive') {
            update(startAt, scheduledEnd);
            toast('Session updated.');
          } else if (start(startAt, scheduledEnd)) {
            toast(scheduledEnd ? `AC started. Stops at ${formatDateTime(scheduledEnd, timeFormat)}.` : 'AC started.');
          } else {
            setShowActiveWarning(true);
          }
          close();
        }}
      />

      <StopSessionModal
        open={sheet?.kind === 'stop' && active !== null}
        session={active}
        timeFormat={timeFormat}
        onClose={close}
        findOverlaps={overlapsFor}
        onSubmit={(endAt, note) => {
          const done = stop(endAt, note);
          if (done) toast(`AC stopped. Saved ${formatHoursMinutes(done.durationMs ?? 0)}.`);
          close();
        }}
      />

      <ManualEntryForm
        open={sheet?.kind === 'manual' || sheet?.kind === 'edit'}
        editing={sheet?.kind === 'edit' ? sheet.session : null}
        timeFormat={timeFormat}
        onClose={close}
        findOverlaps={overlapsFor}
        onSubmit={(startAt, endAt, note) => {
          if (sheet?.kind === 'edit') {
            editSession(sheet.session, startAt, endAt, note);
            toast('Entry updated.');
          } else {
            addManual(startAt, endAt, note);
            toast('Entry saved.');
          }
          close();
        }}
      />

      <DataManagement
        open={sheet?.kind === 'settings'}
        data={data}
        onClose={close}
        onPreferencesChange={setPreferences}
        onImport={replaceAll}
        onClearAll={clearAll}
        notify={(message, tone) => toast(message, { tone })}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this entry?"
        confirmLabel="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            const removed = pendingDelete;
            deleteSession(removed.id);
            toast('Entry deleted.', { action: { label: 'Undo', onClick: () => restoreSession(removed) } });
          }
          setPendingDelete(null);
        }}
        body={
          pendingDelete && (
            <p>
              This session ({formatHoursMinutes(pendingDelete.durationMs)} on{' '}
              {formatDateTime(pendingDelete.startTime, timeFormat)}) will be removed from your local runtime history.
            </p>
          )
        }
      />
    </div>
  );
}

export default function App() {
  return (
    <AppDataProvider>
      <ToastProvider>
        <Dashboard />
      </ToastProvider>
    </AppDataProvider>
  );
}
