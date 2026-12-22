import { Pin, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import type { NoteSummary } from '../../types/api';

export function NoteListSidebar({
  notes,
  selectedNoteId,
  onSelectNote,
  onCreateNote,
  showArchived,
  onToggleArchived,
}: {
  notes: NoteSummary[];
  selectedNoteId?: string;
  onSelectNote: (noteId: string) => void;
  onCreateNote: () => void;
  showArchived: boolean;
  onToggleArchived: () => void;
}) {
  const [filter, setFilter] = useState('');
  const q = filter.trim().toLowerCase();
  const filtered = q
    ? notes.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.excerpt.toLowerCase().includes(q) ||
          n.tags.some((t) => t.name.toLowerCase().includes(q)),
      )
    : notes;

  return (
    <div className="flex h-full flex-col border-r border-border bg-surface">
      <div className="border-b border-border p-3 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-text-primary">Notes</h2>
          <button
            type="button"
            onClick={onCreateNote}
            className="inline-flex items-center gap-1 rounded-lg bg-accent-primary px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            New Note
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-text-secondary" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter notes..."
            aria-label="Filter notes"
            className="w-full rounded-lg border border-border bg-canvas py-1.5 pl-8 pr-2.5 text-xs text-text-primary"
          />
        </div>

        <label className="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={onToggleArchived}
            className="rounded border-border"
          />
          Show archived
        </label>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filtered.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-text-secondary">No notes match.</p>
        ) : (
          filtered.map((note) => {
            const active = note.id === selectedNoteId;
            return (
              <button
                key={note.id}
                type="button"
                onClick={() => onSelectNote(note.id)}
                className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors ${
                  active ? 'bg-accent-primary/10 text-text-primary' : 'hover:bg-subtle'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-sm font-medium text-text-primary">
                    {note.title}
                  </span>
                  {Boolean(note.pinned) && (
                    <Pin className="h-3 w-3 shrink-0 text-accent-primary" />
                  )}
                </div>
                {note.excerpt && (
                  <p className="mt-0.5 line-clamp-2 text-xs text-text-secondary">{note.excerpt}</p>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
