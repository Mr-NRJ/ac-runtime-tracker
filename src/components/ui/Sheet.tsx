import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './Button';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** "alert" renders a centred confirmation dialog instead of a bottom sheet. */
  variant?: 'sheet' | 'alert';
}

/**
 * Modal built on native <dialog>: showModal() gives a focus trap, inert
 * background and Escape-to-close. Focus returns to the opener on close.
 */
export function Sheet({ open, onClose, title, description, children, footer, variant = 'sheet' }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      opener.current?.focus?.();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  const isAlert = variant === 'alert';
  return (
    <dialog
      ref={ref}
      className={isAlert ? 'alert' : 'sheet'}
      role={isAlert ? 'alertdialog' : undefined}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // A click on the dialog element itself (not its panel) is a backdrop click.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
        <div
          className={`sheet-panel flex max-h-[calc(100dvh-24px)] flex-col overflow-y-auto border border-outline-variant/60 bg-surface-lowest text-on-surface shadow-xl dark:bg-surface-container ${
            isAlert ? 'rounded-xl p-6' : 'rounded-t-xl px-6 pt-3 pb-[max(24px,env(safe-area-inset-bottom))]'
          }`}
        >
          {!isAlert && <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-outline-variant" aria-hidden="true" />}
          <header className={`flex items-start justify-between gap-4 ${isAlert ? 'mb-2' : 'mb-4'}`}>
            <div>
              <h2 id={titleId} className={`font-headline ${isAlert ? 'text-title-lg' : 'text-headline'}`}>
                {title}
              </h2>
              {description && (
                <div id={descId} className="mt-1 text-body-md text-on-surface-variant">
                  {description}
                </div>
              )}
            </div>
            {!isAlert && (
              <IconButton label="Close" filled onClick={onClose} className="-mr-2">
                <X size={20} aria-hidden="true" />
              </IconButton>
            )}
          </header>
          <div className="flex flex-col gap-4">{children}</div>
          {footer && <footer className="mt-6 flex items-center justify-end gap-2">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
