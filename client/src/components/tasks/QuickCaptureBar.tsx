import React, { forwardRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { tasksApi } from '../../api/tasks';
import { projectsApi } from '../../api/projects';
import { useToast } from '../../state/ToastContext';
import type { TaskPriority } from '../../types/api';

export const QuickCaptureBar = forwardRef<
  HTMLInputElement,
  {
    defaultScheduledDate?: string | null;
    defaultProjectId?: string | null;
    placeholder?: string;
    onCreated?: () => void;
  }
>(function QuickCaptureBar(
  { defaultScheduledDate = null, defaultProjectId = null, placeholder = 'Quick capture a task... (Press N)', onCreated },
  ref,
) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [projectId, setProjectId] = useState<string>(defaultProjectId ?? '');
  const [dueDate, setDueDate] = useState<string>('');
  const [expanded, setExpanded] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { data: projectsData } = useQuery({
    queryKey: ['projects', false],
    queryFn: () => projectsApi.list(false),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      await tasksApi.create({
        title: trimmed,
        priority,
        project_id: (projectId || defaultProjectId) ?? null,
        scheduled_date: defaultScheduledDate,
        due_date: dueDate || null,
      });
      setTitle('');
      setDueDate('');
      setPriority('medium');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
      ]);
      onCreated?.();
      showToast('Task added.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add task', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-surface p-2.5 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <Plus className="h-4 w-4 shrink-0 text-accent-primary ml-1" />
        <input
          ref={ref}
          type="text"
          value={title}
          onFocus={() => setExpanded(true)}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={placeholder}
          aria-label="Quick capture task title"
          className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-secondary focus:outline-none"
        />
        <button
          type="submit"
          disabled={submitting || !title.trim()}
          className="rounded-lg bg-accent-primary px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
        >
          Add Task
        </button>
      </div>

      {expanded && (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border pt-2 text-xs">
          <select
            aria-label="Task priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            className="rounded-md border border-border bg-canvas px-2 py-1 text-text-primary"
          >
            <option value="low">Low priority</option>
            <option value="medium">Medium priority</option>
            <option value="high">High priority</option>
            <option value="urgent">Urgent priority</option>
          </select>

          {!defaultProjectId && (
            <select
              aria-label="Task project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="rounded-md border border-border bg-canvas px-2 py-1 text-text-primary"
            >
              <option value="">No project (Inbox)</option>
              {(projectsData?.projects ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <label className="flex items-center gap-1 text-text-secondary">
            <span>Due:</span>
            <input
              type="date"
              aria-label="Task due date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-md border border-border bg-canvas px-2 py-1 text-text-primary"
            />
          </label>
        </div>
      )}
    </form>
  );
});
