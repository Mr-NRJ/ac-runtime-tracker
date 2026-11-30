import type { ACSession, TimeFormat } from '../types/session';
import { formatDateTime } from '../utils/dateFormatting';
import { ConfirmDialog } from './ConfirmDialog';

interface OverlapWarningDialogProps {
  overlaps: ACSession[] | null;
  timeFormat: TimeFormat;
  onCancel: () => void;
  onConfirm: () => void;
}

export function OverlapWarningDialog({ overlaps, timeFormat, onCancel, onConfirm }: OverlapWarningDialogProps) {
  const list = overlaps ?? [];
  return (
    <ConfirmDialog
      open={overlaps !== null}
      title="This session overlaps another"
      tone="primary"
      confirmLabel="Save Anyway"
      cancelLabel="Go Back"
      onCancel={onCancel}
      onConfirm={onConfirm}
      body={
        <>
          <p>
            It overlaps {list.length === 1 ? 'this session' : `these ${list.length} sessions`}. Saving both will count
            the shared time twice in your totals.
          </p>
          <ul className="mt-2 flex flex-col gap-1 font-mono text-mono-md text-on-surface tabular-nums">
            {list.map((s) => (
              <li key={s.id}>
                {formatDateTime(s.startTime, timeFormat)} – {s.endTime ? formatDateTime(s.endTime, timeFormat) : 'now (running)'}
              </li>
            ))}
          </ul>
        </>
      }
    />
  );
}
