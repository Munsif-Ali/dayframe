import { ArrowUpLeft, CheckSquare } from 'lucide-react';
import type { NoteBacklink, NoteLinkedTask } from '../../types/api';

export function NoteBacklinksPanel({
  backlinks,
  linkedTasks,
  onNavigateNote,
  onSelectTask,
}: {
  backlinks: NoteBacklink[];
  linkedTasks: NoteLinkedTask[];
  onNavigateNote: (noteId: string) => void;
  onSelectTask?: (taskId: string) => void;
}) {
  return (
    <div className="space-y-4 border-t border-border bg-subtle/30 p-4">
      <div>
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-text-secondary">
          <ArrowUpLeft className="h-3.5 w-3.5" />
          Backlinks ({backlinks.length})
        </h3>
        {backlinks.length === 0 ? (
          <p className="mt-1.5 text-xs text-text-secondary">
            No other notes link to this note yet. Use <code className="font-mono">[[Note Title]]</code> to connect notes.
          </p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {backlinks.map((bl) => (
              <button
                key={bl.source_note_id}
                type="button"
                onClick={() => onNavigateNote(bl.source_note_id)}
                className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary hover:border-accent-primary hover:text-accent-primary"
              >
                {bl.source_title}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-text-secondary">
          <CheckSquare className="h-3.5 w-3.5" />
          Linked Tasks ({linkedTasks.length})
        </h3>
        {linkedTasks.length === 0 ? (
          <p className="mt-1.5 text-xs text-text-secondary">No tasks linked to this note.</p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {linkedTasks.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTask?.(t.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary hover:border-accent-primary"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    t.status === 'done'
                      ? 'bg-accent-success'
                      : t.status === 'in_progress'
                        ? 'bg-accent-primary'
                        : 'bg-text-secondary'
                  }`}
                />
                {t.title}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
