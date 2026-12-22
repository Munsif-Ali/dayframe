import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, FileText, Link2, Play, Plus, Trash2, Unlink, X } from 'lucide-react';
import { tasksApi } from '../../api/tasks';
import { projectsApi } from '../../api/projects';
import { notesApi } from '../../api/notes';
import { useFocus } from '../../state/FocusContext';
import { useToast } from '../../state/ToastContext';
import type { TaskPriority, TaskStatus } from '../../types/api';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ManualTimeLogModal } from '../focus/ManualTimeLogModal';
import { TagChip } from '../common/TagChip';

export function TaskDetailDrawer({
  taskId,
  onClose,
}: {
  taskId: string | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { startSession } = useFocus();
  const { showToast } = useToast();

  const [newSubtask, setNewSubtask] = useState('');
  const [newTag, setNewTag] = useState('');
  const [selectedNoteToLink, setSelectedNoteToLink] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => tasksApi.get(taskId!),
    enabled: Boolean(taskId),
  });

  const { data: projectsData } = useQuery({
    queryKey: ['projects', false],
    queryFn: () => projectsApi.list(false),
    enabled: Boolean(taskId),
  });

  const { data: notesData } = useQuery({
    queryKey: ['notes', { archived: false }],
    queryFn: () => notesApi.list({ archived: false }),
    enabled: Boolean(taskId),
  });

  const task = data?.task ?? null;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
    }
  }, [task?.id, task?.title, task?.description]);

  useEffect(() => {
    if (!taskId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmDeleteOpen && !manualModalOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [taskId, confirmDeleteOpen, manualModalOpen, onClose]);

  if (!taskId) return null;

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['task', taskId] }),
      queryClient.invalidateQueries({ queryKey: ['tasks'] }),
      queryClient.invalidateQueries({ queryKey: ['projects'] }),
    ]);
  };

  const patchTask = async (patch: Parameters<typeof tasksApi.update>[1]) => {
    try {
      await tasksApi.update(taskId, patch);
      await invalidateAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update task', 'error');
    }
  };

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = newSubtask.trim();
    if (!t) return;
    await tasksApi.addSubtask(taskId, t);
    setNewSubtask('');
    await invalidateAll();
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    const cleaned = newTag.trim().replace(/^#/, '');
    if (!cleaned) return;
    const existing = task.tags.map((t) => t.name);
    if (!existing.some((n) => n.toLowerCase() === cleaned.toLowerCase())) {
      await patchTask({ tags: [...existing, cleaned] });
    }
    setNewTag('');
  };

  const handleRemoveTag = async (tagName: string) => {
    if (!task) return;
    await patchTask({ tags: task.tags.map((t) => t.name).filter((n) => n !== tagName) });
  };

  const handleCreateLinkedNote = async () => {
    if (!task) return;
    const res = await notesApi.create({
      title: `${task.title} — Notes`,
      project_id: task.project_id,
      task_id: task.id,
    });
    await Promise.all([invalidateAll(), queryClient.invalidateQueries({ queryKey: ['notes'] })]);
    onClose();
    navigate(`/notes/${res.note.id}`);
  };

  const handleLinkExistingNote = async () => {
    if (!selectedNoteToLink) return;
    await tasksApi.linkNote(taskId, selectedNoteToLink);
    setSelectedNoteToLink('');
    await invalidateAll();
    showToast('Note linked to task.', 'success');
  };

  const handleDeleteTask = async () => {
    await tasksApi.remove(taskId);
    setConfirmDeleteOpen(false);
    await invalidateAll();
    showToast('Task deleted.', 'info');
    onClose();
  };

  const availableNotes = (notesData?.notes ?? []).filter(
    (n) => !(task?.linked_notes ?? []).some((ln) => ln.id === n.id),
  );

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}>
      <aside
        aria-label="Task Details"
        className="flex h-full w-full max-w-[420px] flex-col border-l border-border bg-surface shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-text-primary">Task Details</h2>
          <div className="flex items-center gap-1">
            {task && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                aria-label="Delete task"
                className="rounded-lg p-1.5 text-text-secondary hover:bg-subtle hover:text-accent-danger"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="rounded-lg p-1.5 text-text-secondary hover:bg-subtle hover:text-text-primary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {isLoading || !task ? (
          <div className="p-5 text-sm text-text-secondary">Loading task...</div>
        ) : (
          <div className="flex-1 space-y-5 overflow-y-auto p-4">
            {/* Title */}
            <div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => {
                  if (title.trim() && title.trim() !== task.title) {
                    void patchTask({ title: title.trim() });
                  }
                }}
                aria-label="Task title"
                className="w-full rounded-lg border border-transparent bg-transparent px-1 py-1 text-base font-semibold text-text-primary hover:border-border focus:border-accent-primary focus:bg-canvas focus:outline-none"
              />
            </div>

            {/* Quick Focus & Time Tracking */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-canvas p-3">
              <div className="flex items-center gap-2 text-xs text-text-secondary">
                <Clock className="h-4 w-4 text-accent-primary" />
                <span className="font-mono tabular-nums">
                  Actual: <strong className="text-text-primary">{task.actual_focus_minutes}m</strong>
                  {task.estimated_minutes ? ` / Est: ${task.estimated_minutes}m` : ''}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setManualModalOpen(true)}
                  className="rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-text-primary hover:bg-subtle"
                >
                  + Log Time
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void startSession({
                      mode: 'focus',
                      planned_minutes: 25,
                      task_id: task.id,
                      project_id: task.project_id,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-md bg-accent-primary px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
                >
                  <Play className="h-3 w-3" />
                  Focus 25m
                </button>
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-text-secondary">Status</label>
                <select
                  value={task.status}
                  onChange={(e) => void patchTask({ status: e.target.value as TaskStatus })}
                  className="mt-1 w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-text-primary"
                >
                  <option value="todo">Todo</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-text-secondary">Priority</label>
                <select
                  value={task.priority}
                  onChange={(e) => void patchTask({ priority: e.target.value as TaskPriority })}
                  className="mt-1 w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-text-primary"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-text-secondary">Project</label>
                <select
                  value={task.project_id ?? ''}
                  onChange={(e) => void patchTask({ project_id: e.target.value || null })}
                  className="mt-1 w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-text-primary"
                >
                  <option value="">No project (Inbox)</option>
                  {(projectsData?.projects ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-text-secondary">Estimate (min)</label>
                <input
                  type="number"
                  min={1}
                  defaultValue={task.estimated_minutes ?? ''}
                  onBlur={(e) => {
                    const val = e.target.value.trim();
                    const parsed = val ? Number.parseInt(val, 10) : null;
                    if (parsed !== task.estimated_minutes) {
                      void patchTask({ estimated_minutes: parsed && parsed > 0 ? parsed : null });
                    }
                  }}
                  className="mt-1 w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 font-mono text-text-primary"
                />
              </div>

              <div>
                <label className="block font-medium text-text-secondary">Scheduled Date</label>
                <input
                  type="date"
                  value={task.scheduled_date ?? ''}
                  onChange={(e) => void patchTask({ scheduled_date: e.target.value || null })}
                  className="mt-1 w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 font-mono text-text-primary"
                />
              </div>

              <div>
                <label className="block font-medium text-text-secondary">Due Date</label>
                <input
                  type="date"
                  value={task.due_date ?? ''}
                  onChange={(e) => void patchTask({ due_date: e.target.value || null })}
                  className="mt-1 w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 font-mono text-text-primary"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-medium text-text-secondary">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={() => {
                  if (description !== task.description) {
                    void patchTask({ description });
                  }
                }}
                placeholder="Add context or Markdown notes..."
                className="mt-1 w-full rounded-lg border border-border bg-canvas p-2.5 text-sm text-text-primary"
              />
            </div>

            {/* Tags */}
            <div>
              <label className="block text-xs font-medium text-text-secondary">Tags</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {task.tags.map((tag) => (
                  <TagChip key={tag.id} name={tag.name} onRemove={() => void handleRemoveTag(tag.name)} />
                ))}
              </div>
              <form onSubmit={handleAddTag} className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  placeholder="Add tag..."
                  className="flex-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-xs text-text-primary"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-primary hover:bg-subtle"
                >
                  Add
                </button>
              </form>
            </div>

            {/* Subtasks */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                Subtasks ({task.subtasks.filter((s) => Boolean(s.completed)).length}/{task.subtasks.length})
              </h3>
              <div className="mt-2 space-y-1.5">
                {task.subtasks.map((sub) => {
                  const done = Boolean(sub.completed);
                  return (
                    <div key={sub.id} className="flex items-center gap-2 rounded-md bg-canvas px-2.5 py-1.5">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={done}
                        onClick={() =>
                          void tasksApi
                            .updateSubtask(task.id, sub.id, { completed: !done })
                            .then(invalidateAll)
                        }
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          done
                            ? 'border-accent-success bg-accent-success text-white'
                            : 'border-border bg-surface'
                        }`}
                      >
                        {done && <Check className="h-3 w-3" />}
                      </button>
                      <span
                        className={`flex-1 text-xs ${
                          done ? 'line-through text-text-secondary' : 'text-text-primary'
                        }`}
                      >
                        {sub.title}
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete subtask ${sub.title}`}
                        onClick={() => void tasksApi.deleteSubtask(task.id, sub.id).then(invalidateAll)}
                        className="text-text-secondary hover:text-accent-danger"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={handleAddSubtask} className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  placeholder="Add subtask..."
                  className="flex-1 rounded-lg border border-border bg-canvas px-2.5 py-1 text-xs text-text-primary"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-primary hover:bg-subtle"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </form>
            </div>

            {/* Linked Notes */}
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                  Linked Notes ({task.linked_notes.length})
                </h3>
                <button
                  type="button"
                  onClick={() => void handleCreateLinkedNote()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent-primary hover:underline"
                >
                  <Plus className="h-3 w-3" />
                  New Linked Note
                </button>
              </div>

              <div className="mt-2 space-y-1.5">
                {task.linked_notes.map((note) => (
                  <div
                    key={note.id}
                    className="flex items-center justify-between rounded-md border border-border bg-canvas px-2.5 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate(`/notes/${note.id}`);
                      }}
                      className="flex items-center gap-2 truncate text-xs font-medium text-text-primary hover:text-accent-primary"
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0 text-accent-success" />
                      <span className="truncate">{note.title}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Unlink note ${note.title}`}
                      onClick={() => void tasksApi.unlinkNote(task.id, note.id).then(invalidateAll)}
                      className="text-text-secondary hover:text-accent-danger"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {availableNotes.length > 0 && (
                <div className="mt-2 flex gap-1.5">
                  <select
                    aria-label="Select note to link"
                    value={selectedNoteToLink}
                    onChange={(e) => setSelectedNoteToLink(e.target.value)}
                    className="flex-1 rounded-lg border border-border bg-canvas px-2 py-1 text-xs text-text-primary"
                  >
                    <option value="">Link existing note...</option>
                    {availableNotes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedNoteToLink}
                    onClick={() => void handleLinkExistingNote()}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-primary hover:bg-subtle disabled:opacity-40"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Link
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </aside>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Task"
        description="Are you sure you want to delete this task? Subtasks and note links will be removed, while historical focus sessions are preserved."
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDeleteTask()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      <ManualTimeLogModal
        open={manualModalOpen}
        taskId={task?.id}
        taskTitle={task?.title}
        onClose={() => setManualModalOpen(false)}
      />
    </div>
  );
}
