import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';

interface ToastOptions {
  tone?: 'success' | 'error';
  action?: { label: string; onClick: () => void };
  durationMs?: number;
}

interface ToastState extends ToastOptions {
  id: number;
  message: string;
}

type ShowToast = (message: string, options?: ToastOptions) => void;

const ToastContext = createContext<ShowToast | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const counter = useRef(0);

  const show = useCallback<ShowToast>((message, options = {}) => {
    counter.current += 1;
    setToast({ id: counter.current, message, ...options });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.durationMs ?? (toast.action ? 6000 : 4000));
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* Always-mounted live region so screen readers announce new messages. */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-[448px] justify-center"
      >
        {toast && (
          <div
            key={toast.id}
            className="pointer-events-auto flex w-full items-center justify-between gap-2 rounded-md bg-on-surface px-4 py-2 text-surface shadow-lg"
          >
            <span className="flex items-center gap-2 py-1 text-body-md">
              {toast.tone === 'error' ? (
                <AlertCircle size={18} aria-hidden="true" className="shrink-0" />
              ) : (
                <CheckCircle2 size={18} aria-hidden="true" className="shrink-0" />
              )}
              {toast.message}
            </span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  setToast(null);
                }}
                className="min-h-11 shrink-0 rounded-sm px-2 text-label-lg text-primary-container underline-offset-2 hover:underline dark:text-primary-container"
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ShowToast {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
