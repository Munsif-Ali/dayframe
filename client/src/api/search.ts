import { apiFetch, buildQuery } from './client';
import type { SearchResult } from '../types/api';

export const searchApi = {
  search(params: {
    q?: string;
    type?: 'all' | 'task' | 'note' | 'project';
    tag?: string;
    limit?: number;
  }): Promise<{ results: SearchResult[] }> {
    return apiFetch(`/api/v1/search${buildQuery(params)}`);
  },
};
