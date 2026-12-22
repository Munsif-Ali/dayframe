import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type TestContext, createTestApp } from '../helpers/test-app.js';

describe('Projects & Tasks Integration', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('checks /api/health and /api/v1/health', async () => {
    const res1 = await ctx.app.inject({ method: 'GET', url: '/api/health' });
    expect(res1.statusCode).toBe(200);
    expect(res1.json().status).toBe('ok');
    expect(res1.json().db).toBe('connected');

    const res2 = await ctx.app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(res2.statusCode).toBe(200);
  });

  it('creates, archives, unarchives, and deletes a project with SET NULL on tasks', async () => {
    const createProj = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/projects',
      payload: { name: 'Alpha', description: 'Core work', color: '#4F46E5' }
    });
    expect(createProj.statusCode).toBe(201);
    const projectId = createProj.json().project.id;

    const createTask = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Build API', project_id: projectId, tags: ['backend'] }
    });
    expect(createTask.statusCode).toBe(201);
    const taskId = createTask.json().task.id;

    // Archive project
    const archRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/projects/${projectId}`,
      payload: { archived: true }
    });
    expect(archRes.statusCode).toBe(200);
    expect(archRes.json().project.archived).toBe(true);

    // Default list excludes archived
    const listDefault = await ctx.app.inject({ method: 'GET', url: '/api/v1/projects' });
    expect(listDefault.json().projects).toHaveLength(0);

    // includeArchived=true includes it
    const listAll = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/projects?includeArchived=true'
    });
    expect(listAll.json().projects).toHaveLength(1);

    // Unarchive
    const unarch = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/projects/${projectId}`,
      payload: { archived: false }
    });
    expect(unarch.json().project.archived).toBe(false);

    // Delete project -> task preserved with project_id = null
    const delRes = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/v1/projects/${projectId}`
    });
    expect(delRes.statusCode).toBe(200);

    const taskRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/tasks/${taskId}`
    });
    expect(taskRes.statusCode).toBe(200);
    expect(taskRes.json().task.project_id).toBeNull();
  });

  it('supports Today/Inbox/Upcoming views, subtasks, and reordering', async () => {
    const today = '2026-12-22';

    const inboxTask = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Inbox item' }
    });
    const todayTask = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Today item', scheduled_date: today, priority: 'urgent' }
    });
    const upcomingTask = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Upcoming item', scheduled_date: '2026-12-25' }
    });

    const inboxRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/tasks?view=inbox'
    });
    expect(inboxRes.json().tasks.map((t: { title: string }) => t.title)).toEqual([
      'Inbox item'
    ]);

    const todayRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/tasks?view=today&today=${today}`
    });
    expect(todayRes.json().tasks.map((t: { title: string }) => t.title)).toEqual([
      'Today item'
    ]);

    const upcomingRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/tasks?view=upcoming&today=${today}`
    });
    expect(upcomingRes.json().tasks.map((t: { title: string }) => t.title)).toEqual([
      'Upcoming item'
    ]);

    // Subtasks
    const tId = todayTask.json().task.id;
    const subRes = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/tasks/${tId}/subtasks`,
      payload: { title: 'Step 1' }
    });
    expect(subRes.statusCode).toBe(201);
    const subId = subRes.json().subtask.id;

    const subPatch = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/tasks/${tId}/subtasks/${subId}`,
      payload: { completed: true }
    });
    expect(subPatch.statusCode).toBe(200);
    expect(subPatch.json().subtask.completed).toBe(true);

    // Reorder & transition status
    const reorderRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks/reorder',
      payload: {
        items: [
          { id: upcomingTask.json().task.id, sort_order: 0, status: 'in_progress' },
          { id: inboxTask.json().task.id, sort_order: 1 }
        ]
      }
    });
    expect(reorderRes.statusCode).toBe(200);
    expect(reorderRes.json().updated).toBe(2);
  });

  it('rejects whitespace-only titles with 422 VALIDATION_ERROR', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: '   ' }
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });
});
