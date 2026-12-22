import { apiFetch, buildQuery } from './client';
import type { Project, ProjectWithCounts } from '../types/api';

export const projectsApi = {
  list(includeArchived = false): Promise<{ projects: ProjectWithCounts[] }> {
    return apiFetch(`/api/v1/projects${buildQuery({ includeArchived })}`);
  },
  create(input: { name: string; description?: string; color?: string }): Promise<{ project: Project }> {
    return apiFetch('/api/v1/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  update(
    id: string,
    input: Partial<{ name: string; description: string; color: string; archived: boolean; sort_order: number }>,
  ): Promise<{ project: Project }> {
    return apiFetch(`/api/v1/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
  remove(id: string): Promise<{ deleted: true; id: string }> {
    return apiFetch(`/api/v1/projects/${id}`, { method: 'DELETE' });
  },
};
