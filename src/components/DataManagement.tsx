import { useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, Download, Trash2, Upload } from 'lucide-react';
import type { AppData, Preferences, ThemePreference, TimeFormat } from '../types/session';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { ConfirmDialog } from './ConfirmDialog';
import { downloadExport, MAX_IMPORT_BYTES, parseImport, readFileAsText } from '../services/importExport';
import { completedSessions } from '../utils/sessionCalculations';

interface DataManagementProps {
  open: boolean;
  data: AppData;
  onClose: () => void;
  onPreferencesChange: (p: Partial<Preferences>) => void;
  onImport: (data: AppData) => void;
  onClearAll: () => void;
  notify: (message: string, tone?: 'success' | 'error') => void;
}

export function DataManagement(props: DataManagementProps) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title="Settings" description="Appearance and your locally stored data.">
      {props.open && <DataManagementBody {...props} />}
    </Sheet>
  );
}

function DataManagementBody({ data, onPreferencesChange, onImport, onClearAll, notify }: DataManagementProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [importErrors, setImportErrors] = useState<string[] | null>(null);
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const count = completedSessions(data.sessions).length;
  const hasActive = data.activeSessionId !== null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setImportErrors(null);
    if (file.size > MAX_IMPORT_BYTES) {
      setImportErrors(['File is too large (max 5 MB).']);
      return;
    }
    setImporting(true);
    try {
      const result = parseImport(await readFileAsText(file));
      if (result.ok) setPendingImport(result.data);
      else setImportErrors(result.errors);
    } catch {
      setImportErrors(['The file could not be read.']);
    } finally {
      setImporting(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-title-md">Theme</legend>
        <Segmented<ThemePreference>
          name="theme"
          value={data.preferences.theme}
          onChange={(theme) => onPreferencesChange({ theme })}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
            { value: 'system', label: 'System' },
          ]}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-title-md">Time format</legend>
        <Segmented<TimeFormat>
          name="time-format"
          value={data.preferences.timeFormat}
          onChange={(timeFormat) => onPreferencesChange({ timeFormat })}
          options={[
            { value: '12-hour', label: '12-hour' },
            { value: '24-hour', label: '24-hour' },
          ]}
        />
      </fieldset>

      <section aria-labelledby="data-heading" className="flex flex-col gap-2 border-t border-outline-variant/50 pt-4">
        <h3 id="data-heading" className="text-title-md">
          Your data
        </h3>
        <div className="flex gap-2 rounded-md bg-tertiary-container p-4 text-body-md text-on-tertiary-container">
          <AlertTriangle size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
          <p>
            Records are stored only in this browser on this device. Clearing browser data, site storage, or using private
            browsing can permanently delete them. Export a backup regularly.
          </p>
        </div>
        <p className="text-body-md text-on-surface-variant">
          {count === 1 ? '1 completed session' : `${count} completed sessions`}
          {hasActive ? ' and 1 running session' : ''} stored.
        </p>

        <Button
          variant="secondary"
          icon={<Download size={20} aria-hidden="true" />}
          onClick={() => {
            downloadExport(data, new Date());
            notify('Backup file downloaded.');
          }}
        >
          Export Data
        </Button>

        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="import-input"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
        <Button
          variant="secondary"
          icon={<Upload size={20} aria-hidden="true" />}
          onClick={() => fileInput.current?.click()}
          disabled={importing}
          aria-busy={importing}
        >
          {importing ? 'Reading file…' : 'Import Data'}
        </Button>
        {importErrors && (
          <div role="alert" className="rounded-md bg-error-container px-4 py-2 text-body-md text-on-error-container">
            <p className="font-semibold">This file can’t be imported. Nothing was changed.</p>
            <ul className="mt-1 list-disc pl-5">
              {importErrors.slice(0, 5).map((e) => (
                <li key={e}>{e}</li>
              ))}
              {importErrors.length > 5 && <li>…and {importErrors.length - 5} more problems.</li>}
            </ul>
          </div>
        )}

        <Button variant="destructive" icon={<Trash2 size={20} aria-hidden="true" />} onClick={() => setConfirmClear(true)}>
          Clear All Data
        </Button>
      </section>

      <ConfirmDialog
        open={pendingImport !== null}
        title="Replace all data?"
        tone="primary"
        confirmLabel="Replace Data"
        onCancel={() => setPendingImport(null)}
        onConfirm={() => {
          if (pendingImport) {
            onImport(pendingImport);
            const n = completedSessions(pendingImport.sessions).length;
            notify(`Imported ${n} ${n === 1 ? 'session' : 'sessions'}.`);
          }
          setPendingImport(null);
        }}
        body={
          <p>
            The backup contains {pendingImport ? completedSessions(pendingImport.sessions).length : 0} completed sessions
            {pendingImport?.activeSessionId ? ' and a running session' : ''}. It will replace everything currently stored
            here ({count} sessions{hasActive ? ' and the running session' : ''}).
          </p>
        }
      />

      <ConfirmDialog
        open={confirmClear}
        title="Delete all data?"
        confirmLabel="Delete Everything"
        confirmPhrase="DELETE"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          onClearAll();
          setConfirmClear(false);
          notify('All data cleared.');
        }}
        body={
          <p>
            This permanently removes all {count} sessions{hasActive ? ' and stops the running session' : ''} from this
            browser. It cannot be undone. Export your data first if you may need it.
          </p>
        }
      />
    </>
  );
}

function Segmented<T extends string>({
  name,
  value,
  onChange,
  options,
}: {
  name: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-md bg-surface-low p-1 dark:bg-surface-high">
      {options.map((o) => {
        const checked = o.value === value;
        return (
          <label
            key={o.value}
            className={`flex min-h-11 cursor-pointer items-center justify-center rounded-sm text-label-lg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${
              checked ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-high'
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={checked}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        );
      })}
    </div>
  );
}
