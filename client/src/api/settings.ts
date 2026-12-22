import { apiFetch } from './client';
import type { Settings } from '../types/api';

export const settingsApi = {
  get(): Promise<{ settings: Settings }> {
    return apiFetch('/api/v1/settings');
  },
  update(input: Partial<Settings>): Promise<{ settings: Settings }> {
    return apiFetch('/api/v1/settings', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },
};
