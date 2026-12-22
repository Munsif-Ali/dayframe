import { useCallback, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FileText, Inbox, MoreHorizontal, Pause, Play, Sun, Timer } from 'lucide-react';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { formatSecondsClock, useFocus } from '../../state/FocusContext';
import { CommandPalette } from '../common/CommandPalette';
import { ActiveSessionConflictModal } from '../focus/ActiveSessionConflictModal';
import { TaskDetailDrawer } from '../tasks/TaskDetailDrawer';
import { ErrorBoundary } from './ErrorBoundary';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export interface AppShellOutletContext {
  openTaskDrawer: (taskId: string) => void;
  registerQuickCaptureFocus: (fn: (() => void) | null) => void;
}

export function AppShell() {
  const navigate = useNavigate();
  const { session, remainingSeconds, pauseSession, resumeSession } = useFocus();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const quickCaptureFocusRef = useRef<(() => void) | null>(null);

  const registerQuickCaptureFocus = useCallback((fn: (() => void) | null) => {
    quickCaptureFocusRef.current = fn;
  }, []);

  const handleFocusQuickCapture = useCallback(() => {
    if (quickCaptureFocusRef.current) {
      quickCaptureFocusRef.current();
    } else {
      navigate('/today');
      window.setTimeout(() => quickCaptureFocusRef.current?.(), 50);
    }
  }, [navigate]);

  const shortcutHandlers = useMemo(
    () => ({
      onToggleCommandPalette: () => setPaletteOpen((v) => !v),
      onFocusQuickCapture: handleFocusQuickCapture,
    }),
    [handleFocusQuickCapture],
  );

  useKeyboardShortcuts(shortcutHandlers);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-canvas text-text-primary">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          onQuickCapture={handleFocusQuickCapture}
        />

        <main className="flex-1 overflow-y-auto pb-20 lg:pb-6">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
            <ErrorBoundary>
              <Outlet
                context={{
                  openTaskDrawer: (id: string) => setSelectedTaskId(id),
                  registerQuickCaptureFocus,
                } satisfies AppShellOutletContext}
              />
            </ErrorBoundary>
          </div>
        </main>

        {/* Mobile compact floating active timer bar */}
        {session && (
          <div className="fixed bottom-16 left-3 right-3 z-30 flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2 shadow-lg sm:hidden">
            <div className="flex items-center gap-2 min-w-0">
              <Timer className="h-4 w-4 shrink-0 text-accent-primary" />
              <span className="font-mono text-sm font-bold tabular-nums">
                {formatSecondsClock(remainingSeconds)}
              </span>
              {session.task_title && (
                <span className="truncate text-xs text-text-secondary">{session.task_title}</span>
              )}
            </div>
            {session.status === 'running' ? (
              <button
                type="button"
                onClick={() => void pauseSession()}
                aria-label="Pause timer"
                className="rounded-lg p-1.5 text-text-primary hover:bg-subtle"
              >
                <Pause className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void resumeSession()}
                aria-label="Resume timer"
                className="rounded-lg p-1.5 text-accent-primary hover:bg-subtle"
              >
                <Play className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        {/* Mobile bottom navigation bar */}
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 left-0 right-0 z-20 flex h-14 items-center justify-around border-t border-border bg-surface md:hidden"
        >
          <NavLink
            to="/today"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 text-[11px] font-medium ${
                isActive ? 'text-accent-primary' : 'text-text-secondary'
              }`
            }
          >
            <Sun className="h-4 w-4" />
            Today
          </NavLink>
          <NavLink
            to="/inbox"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 text-[11px] font-medium ${
                isActive ? 'text-accent-primary' : 'text-text-secondary'
              }`
            }
          >
            <Inbox className="h-4 w-4" />
            Inbox
          </NavLink>
          <NavLink
            to="/notes"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 text-[11px] font-medium ${
                isActive ? 'text-accent-primary' : 'text-text-secondary'
              }`
            }
          >
            <FileText className="h-4 w-4" />
            Notes
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-text-secondary"
          >
            <MoreHorizontal className="h-4 w-4" />
            More
          </button>
        </nav>
      </div>

      <TaskDetailDrawer taskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelectTask={(id) => setSelectedTaskId(id)}
      />

      <ActiveSessionConflictModal />
    </div>
  );
}
