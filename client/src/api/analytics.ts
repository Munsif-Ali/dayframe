import { apiFetch, buildQuery } from './client';
import type { AnalyticsRange, AnalyticsResponse } from '../types/api';

export const analyticsApi = {
  get(params: {
    range?: AnalyticsRange;
    today?: string;
    tzOffsetMinutes?: number;
  }): Promise<AnalyticsResponse> {
    return apiFetch(`/api/v1/analytics${buildQuery(params)}`);
  },
};
