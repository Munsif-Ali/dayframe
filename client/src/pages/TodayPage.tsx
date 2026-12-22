import { useEffect, useRef } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText, Pin, Sun } from 'lucide-react';
import { tasksApi } from '../api/tasks';
import { notesApi } from '../api/notes';
import { analyticsApi } from '../api/analytics';
import { useLocalDate } from '../hooks/useLocalDate';
import { useFocus } from '../state/FocusContext';
import { useToast } from '../state/ToastContext';
import type { TaskDetail } from '../types/api';
import type { AppShellOutletContext } from '../components/layout/AppShell';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { FocusTimerWidget } from '../components/focus/FocusTimerWidget';
import { QuickCaptureBar } from '../components/tasks/QuickCaptureBar';
import { TaskListView } from '../components/tasks/TaskListView';

export function TodayPage() {
  const { openTaskDrawer, registerQuickCaptureFocus } = useOutletContext<AppShellOutletContext>();
  const { today, tzOffsetMinutes } = useLocalDate();
  const { startSession } = useFocus();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const quickCaptureRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    registerQuickCaptureFocus(() => quickCaptureRef.current?.focus());
    return () => registerQuickCaptureFocus(null);
  }, [registerQuickCaptureFocus]);

  const {
    data: tasksData,
    isLoading: tasksLoading,
    isError: tasksError,
    refetch: refetchTasks,
  } = useQuery({
    queryKey: ['tasks', 'today', today, tzOffsetMinutes],
    queryFn: () => tasksApi.list({ view: 'today', today, tzOffsetMinutes }),
  });

  const { data: notesData } = useQuery({
    queryKey: ['notes', { archived: false }],
    queryFn: () => notesApi.list({ archived: false }),
  });

  const { data: analyticsData } = useQuery({
    queryKey: ['analytics', '7d', today, tzOffsetMinutes],
    queryFn: () => analyticsApi.get({ range: '7d', today, tzOffsetMinutes }),
  });

  const tasks = tasksData?.tasks ?? [];
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'done' && t.due_date && t.due_date < today,
  );
  const todayTasks = tasks.filter(
    (t) => t.status !== 'done' && (!t.due_date || t.due_date >= today),
  );
  const completedToday = tasks.filter((t) => t.status === 'done');

  const todayEntry = analyticsData?.daily_series.find((d) => d.date === today);
  const focusMinutesToday = todayEntry?.focus_minutes ?? 0;

  const recentNotes = (notesData?.notes ?? []).slice(0, 4);

  const handleToggleComplete = async (task: TaskDetail) => {
    const nextStatus = task.status === 'done' ? 'todo' : 'done';
    try {
      await tasksApi.update(task.id, { status: nextStatus });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics'] }),
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
      ]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update task', 'error');
    }
  };

  const handleStartFocus = (task: TaskDetail) => {
    void startSession({
      mode: 'focus',
      planned_minutes: 25,
      task_id: task.id,
      project_id: task.project_id,
    });
  };

  const formattedDate = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Header & KPI Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Today</h1>
          <p className="text-sm text-text-secondary">{formattedDate}</p>
        </div>

        <div className="flex items-center gap-4 rounded-xl border border-border bg-surface px-4 py-2 text-xs">
          <div>
            <span className="text-text-secondary">Remaining: </span>
            <strong className="font-mono tabular-nums text-text-primary">
              {overdueTasks.length + todayTasks.length}
            </strong>
          </div>
          <div className="h-3.5 w-px bg-border" />
          <div>
            <span className="text-text-secondary">Completed: </span>
            <strong className="font-mono tabular-nums text-accent-success">
              {completedToday.length}
            </strong>
          </div>
          <div className="h-3.5 w-px bg-border" />
          <div>
            <span className="text-text-secondary">Focus Today: </span>
            <strong className="font-mono tabular-nums text-accent-primary">
              {focusMinutesToday}m
            </strong>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <QuickCaptureBar ref={quickCaptureRef} defaultScheduledDate={today} />

          {tasksError && (
            <div className="flex items-center justify-between rounded-xl border border-accent-danger/40 bg-red-50 px-4 py-3 text-sm text-accent-danger dark:bg-red-950/30">
              <span>Could not load today&apos;s tasks.</span>
              <button
                type="button"
                onClick={() => void refetchTasks()}
                className="rounded-lg border border-accent-danger px-2.5 py-1 text-xs font-medium hover:bg-accent-danger hover:text-white"
              >
                Retry
              </button>
            </div>
          )}

          {tasksLoading ? (
            <LoadingSkeleton variant="rows" count={4} />
          ) : tasks.length === 0 ? (
            <EmptyState
              icon={Sun}
              title="All clear for today"
              description="Add a task above to plan your day, or triage items from your Inbox."
              actionLabel="Add a task"
              onAction={() => quickCaptureRef.current?.focus()}
            />
          ) : (
            <div className="space-y-5">
              {overdueTasks.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-accent-danger">
                    Overdue ({overdueTasks.length})
                  </h2>
                  <TaskListView
                    tasks={overdueTasks}
                    today={today}
                    onToggleComplete={(t) => void handleToggleComplete(t)}
                    onSelect={openTaskDrawer}
                    onStartFocus={handleStartFocus}
                  />
                </section>
              )}

              {todayTasks.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    Today ({todayTasks.length})
                  </h2>
                  <TaskListView
                    tasks={todayTasks}
                    today={today}
                    onToggleComplete={(t) => void handleToggleComplete(t)}
                    onSelect={openTaskDrawer}
                    onStartFocus={handleStartFocus}
                  />
                </section>
              )}

              {completedToday.length > 0 && (
                <section className="space-y-2">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-accent-success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Completed Today ({completedToday.length})
                  </h2>
                  <TaskListView
                    tasks={completedToday}
                    today={today}
                    onToggleComplete={(t) => void handleToggleComplete(t)}
                    onSelect={openTaskDrawer}
                  />
                </section>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Focus Timer + Recent/Pinned Notes */}
        <div className="space-y-5">
          <FocusTimerWidget tasks={tasks} />

          <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
                <FileText className="h-4 w-4 text-accent-primary" />
                Recent &amp; Pinned Notes
              </h2>
              <Link to="/notes" className="text-xs font-medium text-accent-primary hover:underline">
                View all
              </Link>
            </div>

            {recentNotes.length === 0 ? (
              <p className="mt-3 text-xs text-text-secondary">
                No notes yet. Create one in the Notes workspace.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {recentNotes.map((note) => (
                  <Link
                    key={note.id}
                    to={`/notes/${note.id}`}
                    className="block rounded-lg border border-border bg-canvas px-3 py-2 hover:border-accent-primary"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-text-primary">
                        {note.title}
                      </span>
                      {Boolean(note.pinned) && <Pin className="h-3 w-3 shrink-0 text-accent-primary" />}
                    </div>
                    {note.excerpt && (
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-text-secondary">
                        {note.excerpt}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
