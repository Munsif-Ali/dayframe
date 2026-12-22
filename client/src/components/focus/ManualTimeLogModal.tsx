import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { focusApi } from '../../api/focus';
import { useToast } from '../../state/ToastContext';

export function ManualTimeLogModal({
  open,
  taskId,
  taskTitle,
  onClose,
}: {
  open: boolean;
  taskId?: string | null;
  taskTitle?: string | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [minutes, setMinutes] = useState('30');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(minutes, 10);
    if (Number.isNaN(parsed) || parsed < 1 || parsed > 600) {
      showToast('Minutes must be between 1 and 600.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await focusApi.manual({
        task_id: taskId ?? null,
        minutes: parsed,
        notes: notes.trim() || undefined,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tasks'] }),
        queryClient.invalidateQueries({ queryKey: ['task'] }),
        queryClient.invalidateQueries({ queryKey: ['focus'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      ]);
      showToast(`Logged ${parsed}m focus time.`, 'success');
      setNotes('');
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log time', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-log-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border border-border bg-surface p-5 shadow-xl"
      >
        <h2 id="manual-log-title" className="text-base font-semibold text-text-primary">
          Log Manual Focus Time
        </h2>
        {taskTitle && (
          <p className="mt-1 text-xs text-text-secondary">
            Task: <span className="font-medium text-text-primary">{taskTitle}</span>
          </p>
        )}

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="manual-minutes" className="block text-xs font-medium text-text-secondary">
              Duration (minutes, 1–600)
            </label>
            <input
              id="manual-minutes"
              type="number"
              min={1}
              max={600}
              required
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-text-primary"
            />
          </div>
          <div>
            <label htmlFor="manual-notes" className="block text-xs font-medium text-text-secondary">
              Notes (optional)
            </label>
            <textarea
              id="manual-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What did you work on?"
              className="mt-1 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-text-primary"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium text-text-primary hover:bg-subtle"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-accent-primary px-3.5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Log Time'}
          </button>
        </div>
      </form>
    </div>
  );
}
