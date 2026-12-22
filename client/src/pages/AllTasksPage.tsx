import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Kanban, LayoutList, List } from 'lucide-react';
import { tasksApi } from '../api/tasks';
import { projectsApi } from '../api/projects';
import { useLocalDate } from '../hooks/useLocalDate';
import { useFocus } from '../state/FocusContext';
import { useToast } from '../state/ToastContext';
import type { TaskDetail, TaskPriority, TaskSort, TaskStatus } from '../types/api';
import type { AppShellOutletContext } from '../components/layout/AppShell';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { QuickCaptureBar } from '../components/tasks/QuickCaptureBar';
import { TaskKanbanView } from '../components/tasks/TaskKanbanView';
import { TaskListView } from '../components/tasks/TaskListView';

export function AllTasksPage() {
  const { openTaskDrawer } = useOutletContext<AppShellOutletContext>();
  const { today } = useLocalDate();
  const { startSession } = useFocus();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [projectFilter, setProjectFilter] = useState<string>('');
  const [tagFilter, setTagFilter] = useState<string>('');
  const [includeArchivedProjects, setIncludeArchivedProjects] = useState(false);
  const [sort, setSort] = useState<TaskSort>('sort_order');
  const [layout, setLayout] = useState<'list' | 'kanban'>('list');

  const { data: projectsData } = useQuery({
    queryKey: ['projects', includeArchivedProjects],
    queryFn: () => projectsApi.list(includeArchivedProjects),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['tasks', 'all', statusFilter, priorityFilter, projectFilter, tagFilter, sort],
    queryFn: () =>
      tasksApi.list({
        view: 'all',
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        projectId: projectFilter || undefined,
        tag: tagFilter.trim() || undefined,
        sort,
      }),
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
          <h1 className="text-2xl font-bold text-text-primary">All Tasks</h1>
          <p className="text-sm text-text-secondary">Filter, sort, and organize across all projects</p>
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

      <QuickCaptureBar />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-3 text-xs">
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TaskStatus | '')}
          className="rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-text-primary"
        >
          <option value="">All statuses</option>
          <option value="todo">Todo</option>
          <option value="in_progress">In Progress</option>
          <option value="done">Done</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | '')}
          className="rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-text-primary"
        >
          <option value="">All priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          aria-label="Filter by project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-text-primary"
        >
          <option value="">All projects</option>
          {(projectsData?.projects ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} {Boolean(p.archived) ? '(Archived)' : ''}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          placeholder="Filter by #tag..."
          aria-label="Filter by tag"
          className="w-32 rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-text-primary"
        />

        <select
          aria-label="Sort tasks"
          value={sort}
          onChange={(e) => setSort(e.target.value as TaskSort)}
          className="rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-text-primary"
        >
          <option value="sort_order">Sort: Manual Order</option>
          <option value="priority">Sort: Priority</option>
          <option value="due_date">Sort: Due Date</option>
          <option value="created_at">Sort: Newest</option>
        </select>

        <label className="ml-auto flex items-center gap-1.5 text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={includeArchivedProjects}
            onChange={(e) => setIncludeArchivedProjects(e.target.checked)}
            className="rounded border-border"
          />
          Show archived projects
        </label>
      </div>

      {isError && (
        <div className="flex items-center justify-between rounded-xl border border-accent-danger/40 bg-red-50 px-4 py-3 text-sm text-accent-danger dark:bg-red-950/30">
          <span>Failed to load tasks.</span>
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
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={LayoutList}
          title="No matching tasks"
          description="Try clearing your filters or add a new task above."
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
