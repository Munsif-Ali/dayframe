import { useFocus, formatSecondsClock } from '../../state/FocusContext';
import { AlertTriangle } from 'lucide-react';

export function ActiveSessionConflictModal() {
  const {
    conflict,
    clearConflict,
    resolveConflictCompleteAndStart,
    resolveConflictCancelAndStart,
  } = useFocus();

  if (!conflict) return null;

  const { activeSession, pendingStart } = conflict;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-accent-warning dark:bg-amber-950/50">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 id="conflict-modal-title" className="text-base font-semibold text-text-primary">
              Active Focus Session Running
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              You already have an active{' '}
              <span className="font-medium text-text-primary">
                {activeSession.mode.replace('_', ' ')}
              </span>{' '}
              session
              {activeSession.task_title ? ` on "${activeSession.task_title}"` : ''} (
              <span className="font-mono tabular-nums">
                {formatSecondsClock(activeSession.remaining_seconds)}
              </span>{' '}
              remaining).
            </p>
            <p className="mt-2 text-sm text-text-secondary">
              Finish or cancel it before starting your {pendingStart.planned_minutes}m{' '}
              {pendingStart.mode.replace('_', ' ')} session.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={clearConflict}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-text-primary hover:bg-subtle"
          >
            Keep Current
          </button>
          <button
            type="button"
            onClick={() => void resolveConflictCancelAndStart()}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-accent-danger hover:bg-subtle"
          >
            Cancel Current &amp; Start New
          </button>
          <button
            type="button"
            onClick={() => void resolveConflictCompleteAndStart()}
            className="rounded-lg bg-accent-primary px-3 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Complete Current &amp; Start New
          </button>
        </div>
      </div>
    </div>
  );
}
