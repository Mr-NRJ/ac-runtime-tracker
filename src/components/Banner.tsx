import type { ReactNode } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { IconButton } from './ui/Button';

export function Banner({ children, onDismiss }: { children: ReactNode; onDismiss?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-2 rounded-md border border-tertiary/30 bg-tertiary-container px-4 py-2 text-on-tertiary-container"
    >
      <div className="flex items-start gap-2 py-2">
        <AlertTriangle size={20} aria-hidden="true" className="shrink-0" />
        <div className="text-body-md">{children}</div>
      </div>
      {onDismiss && (
        <IconButton label="Dismiss" onClick={onDismiss} className="-mr-2 text-on-tertiary-container">
          <X size={18} aria-hidden="true" />
        </IconButton>
      )}
    </div>
  );
}
