import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Inbox, Kanban, List } from 'lucide-react';
import { tasksApi } from '../api/tasks';
import { useLocalDate } from '../hooks/useLocalDate';
import { useFocus } from '../state/FocusContext';
import { useToast } from '../state/ToastContext';
import type { TaskDetail, TaskStatus } from '../types/api';
import type { AppShellOutletContext } from '../components/layout/AppShell';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { QuickCaptureBar } from '../components/tasks/QuickCaptureBar';
import { TaskKanbanView } from '../components/tasks/TaskKanbanView';
import { TaskListView } from '../components/tasks/TaskListView';

export function InboxPage() {
  const { openTaskDrawer, registerQuickCaptureFocus } = useOutletContext<AppShellOutletContext>();
  const { today } = useLocalDate();
  const { startSession } = useFocus();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const quickCaptureRef = useRef<HTMLInputElement | null>(null);
  const [layout, setLayout] = useState<'list' | 'kanban'>('list');

  useEffect(() => {
    registerQuickCaptureFocus(() => quickCaptureRef.current?.focus());
    return () => registerQuickCaptureFocus(null);
  }, [registerQuickCaptureFocus]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['tasks', 'inbox'],
    queryFn: () => tasksApi.list({ view: 'inbox' }),
  });

  const tasks = data?.tasks ?? [];

  const handleMoveStatus = async (task: TaskDetail, status: TaskStatus) => {
    try {
      await tasksApi.update(task.id, { status });
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update task', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Inbox</h1>
          <p className="text-sm text-text-secondary">Unscheduled tasks waiting to be triaged</p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-0.5">
          <button
            type="button"
            onClick={() => setLayout('list')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
              layout === 'list' ? 'bg-subtle text-text-primary' : 'text-text-secondary'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            List
          </button>
          <button
            type="button"
            onClick={() => setLayout('kanban')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
              layout === 'kanban' ? 'bg-subtle text-text-primary' : 'text-text-secondary'
            }`}
          >
            <Kanban className="h-3.5 w-3.5" />
            Kanban
          </button>
        </div>
      </div>

      <QuickCaptureBar
        ref={quickCaptureRef}
        defaultScheduledDate={null}
        placeholder="Capture to Inbox..."
      />

      {isError && (
        <div className="flex items-center justify-between rounded-xl border border-accent-danger/40 bg-red-50 px-4 py-3 text-sm text-accent-danger dark:bg-red-950/30">
          <span>Failed to load Inbox tasks.</span>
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
        <LoadingSkeleton variant="rows" count={4} />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Inbox is empty"
          description="Quickly capture unscheduled ideas or tasks above."
          actionLabel="Capture task"
          onAction={() => quickCaptureRef.current?.focus()}
        />
      ) : layout === 'list' ? (
        <TaskListView
          tasks={tasks}
          today={today}
          onToggleComplete={(t) => void handleMoveStatus(t, t.status === 'done' ? 'todo' : 'done')}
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
      ) : (
        <TaskKanbanView
          tasks={tasks}
          onMoveStatus={(t, status) => void handleMoveStatus(t, status)}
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
      )}
    </div>
  );
}
