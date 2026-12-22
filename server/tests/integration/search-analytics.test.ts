import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type TestContext, createTestApp } from '../helpers/test-app.js';

describe('Search & Analytics Integration', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('searches across tasks, notes, projects, excludes archived, and supports tag-only search', async () => {
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/projects',
      payload: { name: 'Dayframe Core', description: 'SQLite engine' }
    });
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Implement FTS5 search', tags: ['search'] }
    });
    const noteRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/notes',
      payload: { title: 'Search Architecture', content: 'Uses FTS5 unicode61', tags: ['search'] }
    });
    const archivedNote = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/notes',
      payload: { title: 'Old FTS5 Draft', content: 'Archived content', tags: ['search'] }
    });
    await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/notes/${archivedNote.json().note.id}`,
      payload: { archived: true }
    });

    // FTS search for 'FTS5' excludes archived note
    const ftsRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/search?q=FTS5'
    });
    expect(ftsRes.statusCode).toBe(200);
    const ids = ftsRes.json().results.map((r: { entity_id: string }) => r.entity_id);
    expect(ids).toContain(noteRes.json().note.id);
    expect(ids).not.toContain(archivedNote.json().note.id);

    // Empty q + tag filter
    const tagRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/search?tag=search'
    });
    expect(tagRes.statusCode).toBe(200);
    expect(tagRes.json().results).toHaveLength(2); // 1 task + 1 active note
  });

  it('computes analytics KPIs, daily_series, project_breakdown, and streak', async () => {
    const projRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/projects',
      payload: { name: 'Analytics Proj', color: '#10B981' }
    });
    const projectId = projRes.json().project.id;

    const taskRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Estimated Task', project_id: projectId, estimated_minutes: 30, status: 'done' }
    });
    const taskId = taskRes.json().task.id;

    const today = new Date().toISOString().slice(0, 10);
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/focus/manual',
      payload: { task_id: taskId, minutes: 35, ended_at: `${today}T12:00:00.000Z` }
    });

    const analyticsRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/analytics?range=7d&today=${today}&tzOffsetMinutes=0`
    });
    expect(analyticsRes.statusCode).toBe(200);
    const data = analyticsRes.json();
    expect(data.kpis.total_focus_minutes).toBe(35);
    expect(data.kpis.completed_tasks).toBe(1);
    expect(data.kpis.current_streak_days).toBe(1);
    expect(data.kpis.avg_daily_focus_minutes).toBe(5);
    expect(data.daily_series).toHaveLength(7);
    expect(data.project_breakdown[0].focus_minutes).toBe(35);
    expect(data.estimate_vs_actual[0].actual_focus_minutes).toBe(35);
  });
});
