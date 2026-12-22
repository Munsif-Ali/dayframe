import { Check, Menu, Pause, Play, Plus, Search, Timer } from 'lucide-react';
import { formatSecondsClock, useFocus } from '../../state/FocusContext';

export function TopBar({
  onOpenMobileMenu,
  onOpenCommandPalette,
  onQuickCapture,
}: {
  onOpenMobileMenu: () => void;
  onOpenCommandPalette: () => void;
  onQuickCapture: () => void;
}) {
  const { session, remainingSeconds, pauseSession, resumeSession, completeSession } = useFocus();

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-1.5 text-text-secondary hover:bg-subtle hover:text-text-primary lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs text-text-secondary hover:border-accent-primary hover:text-text-primary sm:w-64"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1 text-left truncate">Search or command...</span>
          <kbd className="hidden rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] sm:inline">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="flex items-center gap-2">
        {session && (
          <div className="hidden sm:flex items-center gap-2 rounded-full border border-border bg-canvas px-3 py-1 text-xs">
            <Timer className="h-3.5 w-3.5 text-accent-primary" />
            <span className="font-mono font-semibold tabular-nums text-text-primary">
              {formatSecondsClock(remainingSeconds)}
            </span>
            {session.task_title && (
              <span className="max-w-[140px] truncate text-text-secondary">
                • {session.task_title}
              </span>
            )}
            {session.status === 'running' ? (
              <button
                type="button"
                onClick={() => void pauseSession()}
                aria-label="Pause active timer"
                className="rounded p-0.5 text-text-secondary hover:text-text-primary"
              >
                <Pause className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void resumeSession()}
                aria-label="Resume active timer"
                className="rounded p-0.5 text-text-secondary hover:text-accent-primary"
              >
                <Play className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void completeSession()}
              aria-label="Complete active timer"
              className="rounded p-0.5 text-accent-success hover:opacity-80"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onQuickCapture}
          aria-label="Quick capture task"
          className="inline-flex items-center gap-1.5 rounded-lg bg-accent-primary px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Quick Task</span>
        </button>
      </div>
    </header>
  );
}
