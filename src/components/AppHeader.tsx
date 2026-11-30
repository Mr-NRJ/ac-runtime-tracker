import { Moon, Settings, Snowflake, Sun } from 'lucide-react';
import type { TimeFormat } from '../types/session';
import { formatClock } from '../utils/dateFormatting';
import { IconButton } from './ui/Button';

interface AppHeaderProps {
  now: Date;
  timeFormat: TimeFormat;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

export function AppHeader({ now, timeFormat, isDark, onToggleTheme, onOpenSettings }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-outline-variant/40 bg-surface/95 px-4 pt-[max(8px,env(safe-area-inset-top))] pb-2 backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-container text-primary">
            <Snowflake size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="font-headline text-title-md">AC Runtime Tracker</h1>
            <p className="truncate font-mono text-[13px] leading-[18px] text-on-surface-variant tabular-nums">
              <time dateTime={now.toISOString()} aria-label="Current local date and time">
                {formatClock(now, timeFormat)}
              </time>
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <IconButton label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} filled onClick={onToggleTheme}>
            {isDark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
          </IconButton>
          <IconButton label="Settings and data" filled onClick={onOpenSettings}>
            <Settings size={20} aria-hidden="true" />
          </IconButton>
        </div>
      </div>
    </header>
  );
}
