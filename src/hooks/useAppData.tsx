import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
} from 'react';
import type { ACSession, AppData } from '../types/session';
import { loadAppData, saveAppData, STORAGE_KEY, type LoadError } from '../services/storage';
import { validateAppData } from '../services/importExport';
import { appReducer, finalizeDueSession, type AppAction } from '../state/appReducer';

interface AppDataContextValue {
  data: AppData;
  dispatch: Dispatch<AppAction>;
  loadError: LoadError | null;
  saveFailed: boolean;
  /** A scheduled session that ended while the app was closed (finalized on load). */
  finalizedOnLoad: ACSession | null;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

interface InitState {
  data: AppData;
  loadError: LoadError | null;
  finalizedOnLoad: ACSession | null;
}

function init(): InitState {
  const { data, error } = loadAppData();
  const { state, finalized } = finalizeDueSession(data, new Date());
  return { data: state, loadError: error, finalizedOnLoad: finalized };
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const initial = useRef<InitState | null>(null);
  if (initial.current === null) initial.current = init();
  const { loadError, finalizedOnLoad } = initial.current;

  const [data, dispatch] = useReducer(appReducer, initial.current.data);
  const [saveFailed, setSaveFailed] = useState(false);
  // The object last known to match storage. Unchanged data loaded at startup and
  // data received from another tab are not written back.
  const persisted = useRef<AppData | null>(
    loadError === null && finalizedOnLoad === null ? initial.current.data : null,
  );

  useEffect(() => {
    if (data === persisted.current) return;
    const ok = saveAppData(data);
    if (ok) persisted.current = data;
    setSaveFailed(!ok);
  }, [data]);

  // Keep several open tabs in step so they can never hold two different active sessions.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || e.newValue === null) return;
      try {
        const result = validateAppData(JSON.parse(e.newValue));
        if (result.ok) {
          persisted.current = result.data;
          dispatch({ type: 'replace', data: result.data });
        }
      } catch {
        // Ignore malformed writes from other tabs.
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo(
    () => ({ data, dispatch, loadError, saveFailed, finalizedOnLoad }),
    [data, loadError, saveFailed, finalizedOnLoad],
  );
  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
}
