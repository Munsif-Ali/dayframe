import { useState } from 'react';
import { Check, Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { formatSecondsClock, useFocus } from '../../state/FocusContext';
import type { FocusMode, TaskDetail } from '../../types/api';

const PRESETS: Array<{ label: string; mode: FocusMode; minutes: number }> = [
  { label: '25m Pomodoro', mode: 'focus', minutes: 25 },
  { label: '50m Deep Work', mode: 'focus', minutes: 50 },
  { label: '5m Short Break', mode: 'short_break', minutes: 5 },
  { label: '15m Long Break', mode: 'long_break', minutes: 15 },
];

export function FocusTimerWidget({ tasks = [] }: { tasks?: TaskDetail[] }) {
  const {
    session,
    remainingSeconds,
    isOvertime,
    startSession,
    pauseSession,
    resumeSession,
    completeSession,
    cancelSession,
  } = useFocus();

  const [selectedMode, setSelectedMode] = useState<FocusMode>('focus');
  const [plannedMinutes, setPlannedMinutes] = useState<number>(25);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');

  const handleStart = async () => {
    const mins = Math.max(1, Math.min(180, plannedMinutes || 25));
    await startSession({
      mode: selectedMode,
      planned_minutes: mins,
      task_id: selectedMode === 'focus' && selectedTaskId ? selectedTaskId : null,
    });
  };

  if (session) {
    const totalSeconds = session.planned_minutes * 60;
    const progress = totalSeconds > 0 ? Math.min(1, (totalSeconds - remainingSeconds) / totalSeconds) : 1;

    return (
      <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-accent-primary" />
            <span className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
              {session.mode.replace('_', ' ')}
            </span>
          </div>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              isOvertime
                ? 'bg-amber-100 text-accent-warning dark:bg-amber-950/50'
                : session.status === 'running'
                  ? 'bg-indigo-50 text-accent-primary dark:bg-indigo-950/50'
                  : 'bg-subtle text-text-secondary'
            }`}
          >
            {isOvertime ? 'Ready to complete' : session.status === 'running' ? 'Running' : 'Paused'}
          </span>
        </div>

        <div className="mt-3 flex flex-col items-center py-2">
          <div
            data-testid="timer-display"
            className={`font-mono text-4xl font-bold tabular-nums tracking-tight ${
              isOvertime ? 'text-accent-warning' : 'text-text-primary'
            }`}
          >
            {formatSecondsClock(remainingSeconds)}
          </div>
          {session.task_title && (
            <p className="mt-1.5 max-w-full truncate text-xs font-medium text-text-secondary">
              {session.task_title}
            </p>
          )}
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className="h-full bg-accent-primary transition-all duration-500"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-2">
          {session.status === 'running' ? (
            <button
              type="button"
              onClick={() => void pauseSession()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-text-primary hover:bg-subtle"
            >
              <Pause className="h-4 w-4" />
              Pause
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void resumeSession()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent-primary px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
            >
              <RotateCcw className="h-4 w-4" />
              Resume
            </button>
          )}

          <button
            type="button"
            onClick={() => void completeSession()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent-success px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
          >
            <Check className="h-4 w-4" />
            Complete
          </button>

          <button
            type="button"
            onClick={() => void cancelSession()}
            aria-label="Cancel session"
            title="Cancel session"
            className="inline-flex items-center rounded-lg border border-border bg-surface p-1.5 text-text-secondary hover:bg-subtle hover:text-accent-danger"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Timer className="h-4 w-4 text-accent-primary" />
          <h2 className="text-sm font-semibold text-text-primary">Focus Timer</h2>
        </div>
        <span className="font-mono text-lg font-bold tabular-nums text-text-primary">
          {formatSecondsClock(plannedMinutes * 60)}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {PRESETS.map((p) => {
          const active = selectedMode === p.mode && plannedMinutes === p.minutes;
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setSelectedMode(p.mode);
                setPlannedMinutes(p.minutes);
              }}
              className={`rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                active
                  ? 'border-accent-primary bg-accent-primary/10 text-accent-primary'
                  : 'border-border bg-canvas text-text-secondary hover:text-text-primary'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs text-text-secondary">
          <span>Custom (min):</span>
          <input
            type="number"
            min={1}
            max={180}
            aria-label="Custom duration minutes"
            value={plannedMinutes}
            onChange={(e) => {
              const v = Number.parseInt(e.target.value, 10);
              if (!Number.isNaN(v)) setPlannedMinutes(Math.max(1, Math.min(180, v)));
            }}
            className="w-16 rounded-md border border-border bg-canvas px-2 py-1 font-mono text-xs text-text-primary"
          />
        </label>

        {selectedMode === 'focus' && tasks.length > 0 && (
          <select
            aria-label="Link task to focus session"
            value={selectedTaskId}
            onChange={(e) => setSelectedTaskId(e.target.value)}
            className="min-w-[160px] flex-1 rounded-md border border-border bg-canvas px-2 py-1 text-xs text-text-primary"
          >
            <option value="">Standalone session (no task)</option>
            {tasks
              .filter((t) => t.status !== 'done')
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
          </select>
        )}

        <button
          type="button"
          onClick={() => void handleStart()}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-accent-primary px-3.5 py-1.5 text-sm font-medium text-white hover:opacity-90"
        >
          <Play className="h-3.5 w-3.5" />
          Start Focus
        </button>
      </div>
    </div>
  );
}
