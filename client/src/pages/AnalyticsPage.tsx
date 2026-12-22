import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckSquare, Clock, Flame, TrendingUp } from 'lucide-react';
import { analyticsApi } from '../api/analytics';
import { useLocalDate } from '../hooks/useLocalDate';
import type { AnalyticsRange } from '../types/api';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { FocusTrendChart } from '../components/analytics/FocusTrendChart';
import { KpiCard } from '../components/analytics/KpiCard';
import { ProjectBreakdownChart } from '../components/analytics/ProjectBreakdownChart';

export function AnalyticsPage() {
  const [range, setRange] = useState<AnalyticsRange>('7d');
  const { today, tzOffsetMinutes } = useLocalDate();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['analytics', range, today, tzOffsetMinutes],
    queryFn: () => analyticsApi.get({ range, today, tzOffsetMinutes }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Analytics</h1>
          <p className="text-sm text-text-secondary">Focus time, task completion, and consistency</p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-0.5">
          {(
            [
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: 'all', label: 'All Time' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`rounded-md px-3 py-1 text-xs font-medium ${
                range === r.id ? 'bg-accent-primary text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {isError && (
        <div className="flex items-center justify-between rounded-xl border border-accent-danger/40 bg-red-50 px-4 py-3 text-sm text-accent-danger dark:bg-red-950/30">
          <span>Failed to load analytics.</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-lg border border-accent-danger px-2.5 py-1 text-xs font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {isLoading || !data ? (
        <LoadingSkeleton variant="kpis" count={4} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Total Focus Time"
              value={`${data.kpis.total_focus_minutes}m`}
              icon={Clock}
            />
            <KpiCard
              label="Completed Tasks"
              value={data.kpis.completed_tasks}
              icon={CheckSquare}
            />
            <KpiCard
              label="Avg Daily Focus"
              value={`${data.kpis.avg_daily_focus_minutes}m`}
              icon={TrendingUp}
            />
            <KpiCard
              label="Current Streak"
              value={`${data.kpis.current_streak_days}d`}
              icon={Flame}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface p-4 shadow-sm lg:col-span-2">
              <h2 className="mb-3 text-sm font-semibold text-text-primary">
                Daily Focus Minutes
              </h2>
              <FocusTrendChart data={data.daily_series} />
            </div>

            <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
              <h2 className="mb-3 text-sm font-semibold text-text-primary">
                Focus Time by Project
              </h2>
              <ProjectBreakdownChart data={data.project_breakdown} />
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold text-text-primary">
              Estimated vs. Actual Focus Time
            </h2>
            {data.estimate_vs_actual.length === 0 ? (
              <p className="text-sm text-text-secondary">
                No completed tasks with time estimates in this range.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-text-secondary">
                      <th className="py-2 pr-4 font-medium">Task</th>
                      <th className="py-2 px-4 font-medium text-right">Estimated</th>
                      <th className="py-2 pl-4 font-medium text-right">Actual</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.estimate_vs_actual.map((row) => (
                      <tr key={row.task_id}>
                        <td className="py-2 pr-4 font-medium text-text-primary">{row.title}</td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums text-text-secondary">
                          {row.estimated_minutes}m
                        </td>
                        <td className="py-2 pl-4 text-right font-mono tabular-nums text-text-primary">
                          {row.actual_focus_minutes}m
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
