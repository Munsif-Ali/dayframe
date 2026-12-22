import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type TestContext, createTestApp } from '../helpers/test-app.js';

describe('Focus Timer Integration', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('runs start -> pause -> resume -> complete lifecycle and enforces 409 conflicts', async () => {
    const projRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/projects',
      payload: { name: 'Deep Work' }
    });
    const projectId = projRes.json().project.id;

    const taskRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Write tests', project_id: projectId }
    });
    const taskId = taskRes.json().task.id;

    // Start focus session (inherits project_id)
    const startRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/focus/start',
      payload: { mode: 'focus', planned_minutes: 25, task_id: taskId }
    });
    expect(startRes.statusCode).toBe(201);
    const session = startRes.json().session;
    expect(session.status).toBe('running');
    expect(session.project_id).toBe(projectId);

    // Concurrent start -> 409 Conflict
    const conflictStart = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/focus/start',
      payload: { mode: 'short_break', planned_minutes: 5 }
    });
    expect(conflictStart.statusCode).toBe(409);
    expect(conflictStart.json().error.code).toBe('CONFLICT');
    expect(conflictStart.json().error.details.activeSession.id).toBe(session.id);

    // Pause
    const pauseRes = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/focus/${session.id}/pause`
    });
    expect(pauseRes.statusCode).toBe(200);
    expect(pauseRes.json().session.status).toBe('paused');

    // Duplicate pause -> 409
    const dupPause = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/focus/${session.id}/pause`
    });
    expect(dupPause.statusCode).toBe(409);

    // Resume
    const resumeRes = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/focus/${session.id}/resume`
    });
    expect(resumeRes.statusCode).toBe(200);
    expect(resumeRes.json().session.status).toBe('running');

    // Complete
    const completeRes = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/focus/${session.id}/complete`,
      payload: { notes: 'Finished!' }
    });
    expect(completeRes.statusCode).toBe(200);
    expect(completeRes.json().session.status).toBe('completed');
    expect(completeRes.json().session.notes).toBe('Finished!');

    // Duplicate complete -> 409
    const dupComplete = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/focus/${session.id}/complete`
    });
    expect(dupComplete.statusCode).toBe(409);

    // Active is now null
    const activeRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/focus/active'
    });
    expect(activeRes.json().session).toBeNull();
  });

  it('logs manual focus session and atomically increments task actual_focus_minutes', async () => {
    const taskRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Offline reading' }
    });
    const taskId = taskRes.json().task.id;

    const manualRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/focus/manual',
      payload: { task_id: taskId, minutes: 45, notes: 'Read paper' }
    });
    expect(manualRes.statusCode).toBe(201);
    expect(manualRes.json().session.planned_minutes).toBe(45);
    expect(manualRes.json().session.actual_seconds).toBe(2700);
    expect(manualRes.json().task_actual_focus_minutes).toBe(45);

    const taskCheck = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/tasks/${taskId}`
    });
    expect(taskCheck.json().task.actual_focus_minutes).toBe(45);
  });
});
