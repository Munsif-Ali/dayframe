import { useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar } from 'lucide-react';
import { tasksApi } from '../api/tasks';
import { useLocalDate } from '../hooks/useLocalDate';
import { useFocus } from '../state/FocusContext';
import { useToast } from '../state/ToastContext';
import type { TaskDetail } from '../types/api';
import type { AppShellOutletContext } from '../components/layout/AppShell';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { TaskListView } from '../components/tasks/TaskListView';

export function UpcomingPage() {
  const { openTaskDrawer } = useOutletContext<AppShellOutletContext>();
  const { today, tzOffsetMinutes } = useLocalDate();
  const { startSession } = useFocus();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['tasks', 'upcoming', today, tzOffsetMinutes],
    queryFn: () => tasksApi.list({ view: 'upcoming', today, tzOffsetMinutes, sort: 'due_date' }),
  });

  const tasks = data?.tasks ?? [];

  const grouped = useMemo(() => {
    const map = new Map<string, TaskDetail[]>();
    for (const t of tasks) {
      const dateKey =
        (t.scheduled_date && t.scheduled_date > today ? t.scheduled_date : null) ??
        (t.due_date && t.due_date > today ? t.due_date : null) ??
        'Later';
      const arr = map.get(dateKey) ?? [];
      arr.push(t);
      map.set(dateKey, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [tasks, today]);

  const handleToggle = async (task: TaskDetail) => {
    try {
      await tasksApi.update(task.id, { status: task.status === 'done' ? 'todo' : 'done' });
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update task', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Upcoming</h1>
        <p className="text-sm text-text-secondary">Scheduled and due tasks beyond today</p>
      </div>

      {isError && (
        <div className="flex items-center justify-between rounded-xl border border-accent-danger/40 bg-red-50 px-4 py-3 text-sm text-accent-danger dark:bg-red-950/30">
          <span>Failed to load upcoming tasks.</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-lg border border-accent-danger px-2.5 py-1 text-xs font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {isLoading ? (
        <LoadingSkeleton variant="rows" count={5} />
      ) : grouped.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="Nothing upcoming"
          description="Schedule tasks for future dates or set due dates to see them grouped here."
        />
      ) : (
        <div className="space-y-6">
          {grouped.map(([dateKey, groupTasks]) => (
            <section key={dateKey} className="space-y-2">
              <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-text-secondary">
                {dateKey} ({groupTasks.length})
              </h2>
              <TaskListView
                tasks={groupTasks}
                today={today}
                onToggleComplete={(t) => void handleToggle(t)}
                onSelect={openTaskDrawer}
                onStartFocus={(t) =>
                  void startSession({
                    mode: 'focus',
                    planned_minutes: 25,
                    task_id: t.id,
                    project_id: t.project_id,
                  })
                }
              />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
