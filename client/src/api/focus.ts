import { apiFetch, buildQuery } from './client';
import type { FocusMode, FocusSessionView } from '../types/api';

export const focusApi = {
  getActive(): Promise<{ session: FocusSessionView | null }> {
    return apiFetch('/api/v1/focus/active');
  },
  listSessions(params: { limit?: number; taskId?: string; projectId?: string } = {}): Promise<{ sessions: FocusSessionView[] }> {
    return apiFetch(`/api/v1/focus/sessions${buildQuery(params)}`);
  },
  start(input: {
    mode: FocusMode;
    planned_minutes: number;
    task_id?: string | null;
    project_id?: string | null;
    notes?: string;
  }): Promise<{ session: FocusSessionView }> {
    return apiFetch('/api/v1/focus/start', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  pause(id: string): Promise<{ session: FocusSessionView }> {
    return apiFetch(`/api/v1/focus/${id}/pause`, { method: 'POST' });
  },
  resume(id: string): Promise<{ session: FocusSessionView }> {
    return apiFetch(`/api/v1/focus/${id}/resume`, { method: 'POST' });
  },
  complete(id: string, notes?: string): Promise<{ session: FocusSessionView; task_actual_focus_minutes: number | null }> {
    return apiFetch(`/api/v1/focus/${id}/complete`, {
      method: 'POST',
      body: JSON.stringify(notes !== undefined ? { notes } : {}),
    });
  },
  cancel(id: string): Promise<{ session: FocusSessionView }> {
    return apiFetch(`/api/v1/focus/${id}/cancel`, { method: 'POST' });
  },
  manual(input: {
    task_id?: string | null;
    project_id?: string | null;
    minutes: number;
    ended_at?: string;
    notes?: string;
  }): Promise<{ session: FocusSessionView; task_actual_focus_minutes: number | null }> {
    return apiFetch('/api/v1/focus/manual', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
};
