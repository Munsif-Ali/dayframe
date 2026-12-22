import { apiFetch } from './client';
import type { ImportSummary } from '../types/api';

export const ioApi = {
  exportJsonUrl: '/api/v1/export/json',
  exportMarkdownUrl: '/api/v1/export/markdown',
  importJson(mode: 'replace' | 'merge', data: unknown): Promise<ImportSummary> {
    return apiFetch('/api/v1/import/json', {
      method: 'POST',
      body: JSON.stringify({ mode, data }),
    });
  },
};
