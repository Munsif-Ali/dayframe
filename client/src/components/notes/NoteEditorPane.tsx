import React, { useEffect, useState } from 'react';
import { Archive, Columns, Edit3, Eye, Pin, Save, Trash2 } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { notesApi } from '../../api/notes';
import { projectsApi } from '../../api/projects';
import { useDebouncedSave } from '../../hooks/useDebouncedSave';
import { useToast } from '../../state/ToastContext';
import type { NoteDetail } from '../../types/api';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { TagChip } from '../common/TagChip';
import { MarkdownPreview } from './MarkdownPreview';
import { NoteBacklinksPanel } from './NoteBacklinksPanel';

type EditorMode = 'edit' | 'split' | 'preview';

export function NoteEditorPane({
  note,
  onNavigateNote,
  onCreateWikiNote,
  onDeleted,
  onSelectTask,
}: {
  note: NoteDetail;
  onNavigateNote: (noteId: string) => void;
  onCreateWikiNote: (title: string) => void;
  onDeleted: () => void;
  onSelectTask?: (taskId: string) => void;
}) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [mode, setMode] = useState<EditorMode>('split');
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [newTag, setNewTag] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: projectsData } = useQuery({
    queryKey: ['projects', false],
    queryFn: () => projectsApi.list(false),
  });

  const { status, setStatus, scheduleSave, flushSave } = useDebouncedSave<{
    title: string;
    content: string;
  }>(async (payload, signal) => {
    const trimmed = payload.title.trim();
    if (!trimmed) return;
    await notesApi.update(note.id, { title: trimmed, content: payload.content }, signal);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['note', note.id] }),
      queryClient.invalidateQueries({ queryKey: ['notes'] }),
    ]);
  }, 600);

  // Sync local state when switching notes, flushing pending edits on previous note
  useEffect(() => {
    setTitle(note.title);
    setContent(note.content);
    setStatus('idle');
  }, [note.id]);

  // Ctrl/Cmd + S immediate save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void flushSave({ title, content });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flushSave, title, content]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    scheduleSave({ title: val, content });
  };

  const handleContentChange = (val: string) => {
    setContent(val);
    scheduleSave({ title, content: val });
  };

  const patchMeta = async (patch: Parameters<typeof notesApi.update>[1]) => {
    try {
      await notesApi.update(note.id, patch);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['note', note.id] }),
        queryClient.invalidateQueries({ queryKey: ['notes'] }),
      ]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update note', 'error');
    }
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTag.trim().replace(/^#/, '');
    if (!cleaned) return;
    const existing = note.tags.map((t) => t.name);
    if (!existing.some((n) => n.toLowerCase() === cleaned.toLowerCase())) {
      await patchMeta({ tags: [...existing, cleaned] });
    }
    setNewTag('');
  };

  const handleDelete = async () => {
    await notesApi.remove(note.id);
    setConfirmDelete(false);
    await queryClient.invalidateQueries({ queryKey: ['notes'] });
    showToast('Note deleted.', 'info');
    onDeleted();
  };

  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-1 rounded-lg border border-border bg-canvas p-0.5">
          {(
            [
              { id: 'edit', label: 'Edit', icon: <Edit3 className="h-3.5 w-3.5" /> },
              { id: 'split', label: 'Split', icon: <Columns className="h-3.5 w-3.5" /> },
              { id: 'preview', label: 'Preview', icon: <Eye className="h-3.5 w-3.5" /> },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                mode === m.id
                  ? 'bg-surface text-text-primary shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {m.icon}
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-text-secondary" aria-live="polite">
            {status === 'saving'
              ? 'Saving...'
              : status === 'saved'
                ? 'Saved'
                : status === 'error'
                  ? 'Save failed'
                  : ''}
          </span>

          <button
            type="button"
            onClick={() => void flushSave({ title, content })}
            title="Save now (Ctrl/Cmd+S)"
            aria-label="Save note"
            className="rounded-lg border border-border bg-canvas p-1.5 text-text-secondary hover:text-text-primary"
          >
            <Save className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => void patchMeta({ pinned: !Boolean(note.pinned) })}
            aria-label={Boolean(note.pinned) ? 'Unpin note' : 'Pin note'}
            title={Boolean(note.pinned) ? 'Unpin' : 'Pin'}
            className={`rounded-lg border border-border p-1.5 ${
              Boolean(note.pinned)
                ? 'bg-accent-primary/10 text-accent-primary border-accent-primary'
                : 'bg-canvas text-text-secondary hover:text-text-primary'
            }`}
          >
            <Pin className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => void patchMeta({ archived: !Boolean(note.archived) })}
            aria-label={Boolean(note.archived) ? 'Unarchive note' : 'Archive note'}
            title={Boolean(note.archived) ? 'Unarchive' : 'Archive'}
            className="rounded-lg border border-border bg-canvas p-1.5 text-text-secondary hover:text-text-primary"
          >
            <Archive className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label="Delete note"
            title="Delete note"
            className="rounded-lg border border-border bg-canvas p-1.5 text-text-secondary hover:text-accent-danger"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Title & Metadata */}
      <div className="border-b border-border px-4 py-3 space-y-2">
        <input
          type="text"
          value={title}
          onChange={(e) => handleTitleChange(e.target.value)}
          aria-label="Note title"
          placeholder="Note title..."
          className="w-full bg-transparent text-xl font-bold text-text-primary focus:outline-none"
        />

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Note project"
            value={note.project_id ?? ''}
            onChange={(e) => void patchMeta({ project_id: e.target.value || null })}
            className="rounded-md border border-border bg-canvas px-2 py-1 text-text-primary"
          >
            <option value="">No project</option>
            {(projectsData?.projects ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {note.tags.map((t) => (
            <TagChip
              key={t.id}
              name={t.name}
              onRemove={() =>
                void patchMeta({
                  tags: note.tags.map((x) => x.name).filter((n) => n !== t.name),
                })
              }
            />
          ))}

          <form onSubmit={handleAddTag} className="inline-flex items-center gap-1">
            <input
              type="text"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              placeholder="+ tag"
              className="w-20 rounded-md border border-border bg-canvas px-2 py-0.5 text-xs text-text-primary"
            />
          </form>
        </div>
      </div>

      {/* Editor / Preview Area */}
      <div
        className={`flex-1 overflow-hidden ${
          mode === 'split' ? 'grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border' : 'flex flex-col'
        }`}
      >
        {(mode === 'edit' || mode === 'split') && (
          <textarea
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            aria-label="Note Markdown content"
            placeholder="Write Markdown here... Link notes with [[Note Title]]."
            className="h-full min-h-[260px] w-full flex-1 resize-none bg-canvas p-4 font-mono text-sm leading-relaxed text-text-primary focus:outline-none"
          />
        )}

        {(mode === 'preview' || mode === 'split') && (
          <div className="h-full min-h-[260px] flex-1 overflow-y-auto bg-surface p-4">
            <MarkdownPreview
              content={content}
              outgoingLinks={note.outgoing_links}
              onWikiLinkClick={(rawTitle, targetNoteId) => {
                if (targetNoteId) {
                  onNavigateNote(targetNoteId);
                } else {
                  onCreateWikiNote(rawTitle);
                }
              }}
            />
          </div>
        )}
      </div>

      <NoteBacklinksPanel
        backlinks={note.backlinks}
        linkedTasks={note.linked_tasks}
        onNavigateNote={onNavigateNote}
        onSelectTask={onSelectTask}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Note"
        description="Are you sure you want to permanently delete this note?"
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
