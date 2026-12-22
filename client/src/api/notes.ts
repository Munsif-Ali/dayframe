import { apiFetch, buildQuery } from './client';
import type { NoteDetail, NoteSummary } from '../types/api';

export interface ListNotesParams {
  projectId?: string;
  tag?: string;
  archived?: boolean;
  pinned?: boolean;
}

export const notesApi = {
  list(params: ListNotesParams = {}): Promise<{ notes: NoteSummary[] }> {
    return apiFetch(`/api/v1/notes${buildQuery({ ...params })}`);
  },
  get(id: string): Promise<{ note: NoteDetail }> {
    return apiFetch(`/api/v1/notes/${id}`);
  },
  create(input: {
    title: string;
    content?: string;
    project_id?: string | null;
    tags?: string[];
    pinned?: boolean;
    task_id?: string;
  }): Promise<{ note: NoteDetail }> {
    return apiFetch('/api/v1/notes', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  update(
    id: string,
    input: Partial<{
      title: string;
      content: string;
      project_id: string | null;
      tags: string[];
      pinned: boolean;
      archived: boolean;
    }>,
    signal?: AbortSignal,
  ): Promise<{ note: NoteDetail }> {
    return apiFetch(`/api/v1/notes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
      signal,
    });
  },
  remove(id: string): Promise<{ deleted: true; id: string }> {
    return apiFetch(`/api/v1/notes/${id}`, { method: 'DELETE' });
  },
};
