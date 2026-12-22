import type { DatabaseSync } from 'node:sqlite';
import type { AnalyticsResponse } from '../types/domain.js';
import {
  addDaysToDateString,
  getLocalTodayDate,
  toLocalDateString
} from '../utils/date.js';
import { computeFocusMinutesIncrement } from '../utils/focus-math.js';

function daysBetweenInclusive(startDate: string, endDate: string): number {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.max(1, Math.floor((endMs - startMs) / 86_400_000) + 1);
}

export function getAnalytics(
  db: DatabaseSync,
  opts: {
    range: '7d' | '30d' | 'all';
    today?: string;
    tzOffsetMinutes: number;
  }
): AnalyticsResponse {
  const todayStr = opts.today ?? getLocalTodayDate(opts.tzOffsetMinutes);

  const sessionRows = db
    .prepare(
      `SELECT f.project_id, f.actual_seconds, f.ended_at, p.name AS project_name, p.color AS project_color
       FROM focus_sessions f
       LEFT JOIN projects p ON p.id = f.project_id
       WHERE f.status = 'completed' AND f.mode = 'focus' AND f.ended_at IS NOT NULL`
    )
    .all() as unknown as Array<{
    project_id: string | null;
    actual_seconds: number;
    ended_at: string;
    project_name: string | null;
    project_color: string | null;
  }>;

  const taskRows = db
    .prepare(
      `SELECT completed_at FROM tasks WHERE status = 'done' AND completed_at IS NOT NULL`
    )
    .all() as unknown as Array<{ completed_at: string }>;

  // Compute all-time daily focus minutes for streak and 'all' range start
  const allFocusByDay = new Map<string, number>();
  let earliestDate: string | null = null;

  for (const s of sessionRows) {
    const localDay = toLocalDateString(s.ended_at, opts.tzOffsetMinutes);
    const mins = computeFocusMinutesIncrement(s.actual_seconds);
    allFocusByDay.set(localDay, (allFocusByDay.get(localDay) ?? 0) + mins);
    if (!earliestDate || localDay < earliestDate) {
      earliestDate = localDay;
    }
  }

  const allCompletedByDay = new Map<string, number>();
  for (const t of taskRows) {
    const localDay = toLocalDateString(t.completed_at, opts.tzOffsetMinutes);
    allCompletedByDay.set(localDay, (allCompletedByDay.get(localDay) ?? 0) + 1);
    if (!earliestDate || localDay < earliestDate) {
      earliestDate = localDay;
    }
  }

  let windowStart: string;
  let windowDays: number;
  if (opts.range === '7d') {
    windowStart = addDaysToDateString(todayStr, -6);
    windowDays = 7;
  } else if (opts.range === '30d') {
    windowStart = addDaysToDateString(todayStr, -29);
    windowDays = 30;
  } else {
    windowStart = earliestDate && earliestDate <= todayStr ? earliestDate : todayStr;
    windowDays = daysBetweenInclusive(windowStart, todayStr);
  }

  // Build daily_series for [windowStart, todayStr]
  const daily_series: AnalyticsResponse['daily_series'] = [];
  let total_focus_minutes = 0;
  let completed_tasks = 0;

  let cursor = windowStart;
  while (cursor <= todayStr) {
    const focusMins = allFocusByDay.get(cursor) ?? 0;
    const tasksDone = allCompletedByDay.get(cursor) ?? 0;
    total_focus_minutes += focusMins;
    completed_tasks += tasksDone;
    daily_series.push({
      date: cursor,
      focus_minutes: focusMins,
      completed_tasks: tasksDone
    });
    cursor = addDaysToDateString(cursor, 1);
  }

  // Current streak: consecutive local days with >= 1 focus minute ending on today (or yesterday)
  let current_streak_days = 0;
  const todayFocus = allFocusByDay.get(todayStr) ?? 0;
  let streakDay = todayFocus >= 1 ? todayStr : addDaysToDateString(todayStr, -1);
  while ((allFocusByDay.get(streakDay) ?? 0) >= 1) {
    current_streak_days += 1;
    streakDay = addDaysToDateString(streakDay, -1);
  }

  const avg_daily_focus_minutes = Math.round(total_focus_minutes / windowDays);

  // Project breakdown within [windowStart, todayStr]
  const projectMap = new Map<
    string,
    { project_id: string | null; project_name: string; color: string; focus_minutes: number }
  >();

  for (const s of sessionRows) {
    const localDay = toLocalDateString(s.ended_at, opts.tzOffsetMinutes);
    if (localDay < windowStart || localDay > todayStr) continue;
    const mins = computeFocusMinutesIncrement(s.actual_seconds);
    if (mins <= 0) continue;

    const key = s.project_id ?? '__none__';
    const existing = projectMap.get(key);
    if (existing) {
      existing.focus_minutes += mins;
    } else {
      projectMap.set(key, {
        project_id: s.project_id,
        project_name: s.project_name ?? 'No Project',
        color: s.project_color ?? '#94A3B8',
        focus_minutes: mins
      });
    }
  }

  const project_breakdown = Array.from(projectMap.values()).sort(
    (a, b) => b.focus_minutes - a.focus_minutes
  );

  // Estimate vs actual for tasks with estimated_minutes
  const estimate_vs_actual = db
    .prepare(
      `SELECT id AS task_id, title, estimated_minutes, actual_focus_minutes
       FROM tasks
       WHERE estimated_minutes IS NOT NULL
         AND (status = 'done' OR actual_focus_minutes > 0)
       ORDER BY updated_at DESC
       LIMIT 20`
    )
    .all() as unknown as AnalyticsResponse['estimate_vs_actual'];

  return {
    range: opts.range,
    kpis: {
      total_focus_minutes,
      completed_tasks,
      avg_daily_focus_minutes,
      current_streak_days
    },
    daily_series,
    project_breakdown,
    estimate_vs_actual
  };
}
