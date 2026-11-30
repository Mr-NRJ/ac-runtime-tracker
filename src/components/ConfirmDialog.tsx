import { useState, type ReactNode } from 'react';
import { Sheet } from './ui/Sheet';
import { Button } from './ui/Button';
import { TextField } from './ui/Fields';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  /** When set, the user must type this exact text before confirming. */
  confirmPhrase?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  confirmPhrase,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Sheet open={open} onClose={onCancel} title={title} variant="alert">
      {open && (
        <ConfirmBody
          body={body}
          confirmLabel={confirmLabel}
          cancelLabel={cancelLabel}
          tone={tone}
          confirmPhrase={confirmPhrase}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      )}
    </Sheet>
  );
}

function ConfirmBody({
  body,
  confirmLabel,
  cancelLabel,
  tone,
  confirmPhrase,
  onConfirm,
  onCancel,
}: Omit<ConfirmDialogProps, 'open' | 'title'>) {
  const [typed, setTyped] = useState('');
  const canConfirm = !confirmPhrase || typed.trim() === confirmPhrase;
  return (
    <>
      <div className="text-body-md text-on-surface-variant">{body}</div>
      {confirmPhrase && (
        <TextField
          label={`Type ${confirmPhrase} to confirm`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
      )}
      <div className="mt-2 flex items-center justify-end gap-2">
        <Button variant="ghost" className="px-4" onClick={onCancel} autoFocus>
          {cancelLabel}
        </Button>
        <Button variant={tone === 'danger' ? 'destructive' : 'primary'} onClick={onConfirm} disabled={!canConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </>
  );
}
