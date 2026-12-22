import { apiFetch, buildQuery } from './client';
import type {
  Subtask,
  TaskDetail,
  TaskFullDetail,
  TaskPriority,
  TaskSort,
  TaskStatus,
  TaskView,
} from '../types/api';

export interface ListTasksParams {
  view?: TaskView;
  today?: string;
  tzOffsetMinutes?: number;
  projectId?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  tag?: string;
  sort?: TaskSort;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  due_date?: string | null;
  scheduled_date?: string | null;
  estimated_minutes?: number | null;
  project_id?: string | null;
  tags?: string[];
}

export type UpdateTaskInput = Partial<CreateTaskInput>;

export const tasksApi = {
  list(params: ListTasksParams = {}): Promise<{ tasks: TaskDetail[] }> {
    return apiFetch(`/api/v1/tasks${buildQuery({ ...params })}`);
  },
  get(id: string): Promise<{ task: TaskFullDetail }> {
    return apiFetch(`/api/v1/tasks/${id}`);
  },
  create(input: CreateTaskInput): Promise<{ task: TaskDetail }> {
    return apiFetch('/api/v1/tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  update(id: string, input: UpdateTaskInput): Promise<{ task: TaskDetail }> {
    return apiFetch(`/api/v1/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  remove(id: string): Promise<{ deleted: true; id: string }> {
    return apiFetch(`/api/v1/tasks/${id}`, { method: 'DELETE' });
  },
  reorder(items: Array<{ id: string; sort_order: number; status?: TaskStatus }>): Promise<{ updated: number }> {
    return apiFetch('/api/v1/tasks/reorder', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
  },
  addSubtask(taskId: string, title: string): Promise<{ subtask: Subtask }> {
    return apiFetch(`/api/v1/tasks/${taskId}/subtasks`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  },
  updateSubtask(
    taskId: string,
    subtaskId: string,
    input: Partial<{ title: string; completed: boolean; sort_order: number }>,
  ): Promise<{ subtask: Subtask }> {
    return apiFetch(`/api/v1/tasks/${taskId}/subtasks/${subtaskId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  deleteSubtask(taskId: string, subtaskId: string): Promise<{ deleted: true }> {
    return apiFetch(`/api/v1/tasks/${taskId}/subtasks/${subtaskId}`, {
      method: 'DELETE',
    });
  },
  linkNote(taskId: string, noteId: string): Promise<{ linked: true }> {
    return apiFetch(`/api/v1/tasks/${taskId}/notes/${noteId}`, {
      method: 'POST',
    });
  },
  unlinkNote(taskId: string, noteId: string): Promise<{ linked: false }> {
    return apiFetch(`/api/v1/tasks/${taskId}/notes/${noteId}`, {
      method: 'DELETE',
    });
  },
};
