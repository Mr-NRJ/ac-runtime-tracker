import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';

/**
 * Small "i" button that toggles an explanation. Works with tap (no hover on
 * touch screens), keyboard (Enter/Space, Escape to close) and screen readers.
 */
export function InfoTooltip({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrapper = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span ref={wrapper} className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="-m-2 inline-flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
      >
        <Info size={16} aria-hidden="true" />
      </button>
      <span
        id={id}
        role="note"
        hidden={!open}
        className="absolute top-full right-0 z-30 mt-2 w-64 rounded-md border border-outline-variant bg-surface-lowest p-3 text-left text-body-md text-on-surface shadow-lg dark:bg-surface-high"
      >
        {children}
      </span>
    </span>
  );
}
