import { useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, FileText, Folder, Kanban, List, Plus, Trash2 } from 'lucide-react';
import { projectsApi } from '../api/projects';
import { tasksApi } from '../api/tasks';
import { notesApi } from '../api/notes';
import { useLocalDate } from '../hooks/useLocalDate';
import { useFocus } from '../state/FocusContext';
import { useToast } from '../state/ToastContext';
import type { TaskDetail, TaskStatus } from '../types/api';
import type { AppShellOutletContext } from '../components/layout/AppShell';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { QuickCaptureBar } from '../components/tasks/QuickCaptureBar';
import { TaskKanbanView } from '../components/tasks/TaskKanbanView';
import { TaskListView } from '../components/tasks/TaskListView';

export function ProjectPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { openTaskDrawer } = useOutletContext<AppShellOutletContext>();
  const { today } = useLocalDate();
  const { startSession } = useFocus();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'tasks' | 'notes'>('tasks');
  const [layout, setLayout] = useState<'list' | 'kanban'>('list');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: projectsData, isLoading: projectsLoading } = useQuery({
    queryKey: ['projects', true],
    queryFn: () => projectsApi.list(true),
  });

  const project = (projectsData?.projects ?? []).find((p) => p.id === projectId);

  const { data: tasksData, isLoading: tasksLoading } = useQuery({
    queryKey: ['tasks', 'project', projectId],
    queryFn: () => tasksApi.list({ view: 'all', projectId }),
    enabled: Boolean(projectId),
  });

  const { data: notesData, isLoading: notesLoading } = useQuery({
    queryKey: ['notes', { projectId, archived: false }],
    queryFn: () => notesApi.list({ projectId, archived: false }),
    enabled: Boolean(projectId),
  });

  const tasks = tasksData?.tasks ?? [];
  const notes = notesData?.notes ?? [];

  const handleMoveStatus = async (task: TaskDetail, status: TaskStatus) => {
    await tasksApi.update(task.id, { status });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['tasks'] }),
      queryClient.invalidateQueries({ queryKey: ['projects'] }),
    ]);
  };

  const handleArchiveToggle = async () => {
    if (!project) return;
    const next = !Boolean(project.archived);
    await projectsApi.update(project.id, { archived: next });
    await queryClient.invalidateQueries({ queryKey: ['projects'] });
    showToast(next ? 'Project archived.' : 'Project unarchived.', 'info');
  };

  const handleDeleteProject = async () => {
    if (!project) return;
    await projectsApi.remove(project.id);
    setConfirmDelete(false);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['projects'] }),
      queryClient.invalidateQueries({ queryKey: ['tasks'] }),
      queryClient.invalidateQueries({ queryKey: ['notes'] }),
    ]);
    showToast('Project deleted. Associated tasks and notes moved to Inbox.', 'info');
    navigate('/today');
  };

  const handleCreateProjectNote = async () => {
    if (!projectId) return;
    const res = await notesApi.create({ title: `${project?.name ?? 'Project'} Note`, project_id: projectId });
    await queryClient.invalidateQueries({ queryKey: ['notes'] });
    navigate(`/notes/${res.note.id}`);
  };

  if (projectsLoading) {
    return <LoadingSkeleton variant="rows" count={4} />;
  }

  if (!project) {
    return (
      <EmptyState
        icon={Folder}
        title="Project not found"
        description="This project may have been deleted."
        actionLabel="Go to Today"
        onAction={() => navigate('/today')}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className="h-4 w-4 rounded-full shrink-0"
            style={{ backgroundColor: project.color }}
          />
          <div>
            <h1 className="text-2xl font-bold text-text-primary">{project.name}</h1>
            {project.description && (
              <p className="text-sm text-text-secondary">{project.description}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleArchiveToggle()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-subtle"
          >
            <Archive className="h-3.5 w-3.5" />
            {Boolean(project.archived) ? 'Unarchive' : 'Archive'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-accent-danger hover:bg-subtle"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>

      {/* Tabs + Layout Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('tasks')}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              tab === 'tasks' ? 'bg-accent-primary/10 text-accent-primary' : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Tasks ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              tab === 'notes' ? 'bg-accent-primary/10 text-accent-primary' : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Notes ({notes.length})
          </button>
        </div>

        {tab === 'tasks' && (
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
        )}
      </div>

      {tab === 'tasks' ? (
        <div className="space-y-4">
          <QuickCaptureBar defaultProjectId={project.id} placeholder={`Add task to ${project.name}...`} />
          {tasksLoading ? (
            <LoadingSkeleton variant="rows" count={4} />
          ) : tasks.length === 0 ? (
            <EmptyState
              icon={Folder}
              title="No tasks in this project"
              description="Use the quick capture bar above to add your first task."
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
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleCreateProjectNote()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent-primary px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              New Project Note
            </button>
          </div>
          {notesLoading ? (
            <LoadingSkeleton variant="cards" count={3} />
          ) : notes.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No project notes yet"
              description="Create a Markdown note linked to this project."
              actionLabel="New Project Note"
              onAction={() => void handleCreateProjectNote()}
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {notes.map((n) => (
                <Link
                  key={n.id}
                  to={`/notes/${n.id}`}
                  className="rounded-xl border border-border bg-surface p-4 hover:border-accent-primary"
                >
                  <h3 className="font-semibold text-text-primary">{n.title}</h3>
                  {n.excerpt && (
                    <p className="mt-1 line-clamp-2 text-xs text-text-secondary">{n.excerpt}</p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Project"
        description="Deleting this project will preserve all its tasks, notes, and focus sessions (they will become unassigned)."
        confirmLabel="Delete Project"
        destructive
        onConfirm={() => void handleDeleteProject()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
