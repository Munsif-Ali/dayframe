import { useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { notesApi } from '../api/notes';
import { useToast } from '../state/ToastContext';
import type { AppShellOutletContext } from '../components/layout/AppShell';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { NoteEditorPane } from '../components/notes/NoteEditorPane';
import { NoteListSidebar } from '../components/notes/NoteListSidebar';

export function NotesPage() {
  const { noteId } = useParams<{ noteId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { openTaskDrawer } = useOutletContext<AppShellOutletContext>();
  const { showToast } = useToast();
  const [showArchived, setShowArchived] = useState(false);

  const { data: listData, isLoading: listLoading } = useQuery({
    queryKey: ['notes', { archived: showArchived }],
    queryFn: () => notesApi.list({ archived: showArchived }),
  });

  const notes = listData?.notes ?? [];
  const activeNoteId = noteId ?? notes[0]?.id;

  const { data: noteData, isLoading: noteLoading } = useQuery({
    queryKey: ['note', activeNoteId],
    queryFn: () => notesApi.get(activeNoteId!),
    enabled: Boolean(activeNoteId),
  });

  const handleCreateNote = async (title = 'Untitled Note') => {
    try {
      const res = await notesApi.create({ title });
      await queryClient.invalidateQueries({ queryKey: ['notes'] });
      navigate(`/notes/${res.note.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create note', 'error');
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-sm md:grid md:grid-cols-[260px_1fr]">
      <div className="h-64 md:h-auto">
        <NoteListSidebar
          notes={notes}
          selectedNoteId={activeNoteId}
          onSelectNote={(id) => navigate(`/notes/${id}`)}
          onCreateNote={() => void handleCreateNote()}
          showArchived={showArchived}
          onToggleArchived={() => setShowArchived((v) => !v)}
        />
      </div>

      <div className="min-w-0 flex-1">
        {listLoading || (activeNoteId && noteLoading) ? (
          <div className="p-6">
            <LoadingSkeleton variant="rows" count={4} />
          </div>
        ) : !noteData?.note ? (
          <div className="p-6">
            <EmptyState
              icon={FileText}
              title="No note selected"
              description="Create a Markdown note and connect ideas using [[Wiki-Links]]."
              actionLabel="Create Note"
              onAction={() => void handleCreateNote()}
            />
          </div>
        ) : (
          <NoteEditorPane
            note={noteData.note}
            onNavigateNote={(id) => navigate(`/notes/${id}`)}
            onCreateWikiNote={(rawTitle) => void handleCreateNote(rawTitle)}
            onDeleted={() => navigate('/notes')}
            onSelectTask={openTaskDrawer}
          />
        )}
      </div>
    </div>
  );
}
