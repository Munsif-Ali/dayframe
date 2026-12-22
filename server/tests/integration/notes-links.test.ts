import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type TestContext, createTestApp } from '../helpers/test-app.js';

describe('Notes & Wiki-Links Integration', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('resolves [[wiki-links]] on create/rename and links tasks bidirectionally', async () => {
    const taskRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Design Database' }
    });
    const taskId = taskRes.json().task.id;

    // Note A references [[Design Notes]] before Design Notes exists, plus self-link [[Note A]]
    const noteARes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/notes',
      payload: {
        title: 'Note A',
        content: 'See [[Design Notes]] and self [[Note A]].',
        task_id: taskId,
        tags: ['architecture']
      }
    });
    expect(noteARes.statusCode).toBe(201);
    const noteA = noteARes.json().note;
    expect(noteA.outgoing_links).toEqual([
      { raw_title: 'Design Notes', target_note_id: null, target_title: null }
    ]);
    expect(noteA.linked_tasks).toHaveLength(1);

    // Create Note B as 'Temp', then rename to 'Design Notes'
    const noteBRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/notes',
      payload: { title: 'Temp', content: 'Initial draft' }
    });
    const noteBId = noteBRes.json().note.id;

    const renameRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/notes/${noteBId}`,
      payload: { title: 'Design Notes' }
    });
    expect(renameRes.statusCode).toBe(200);
    expect(renameRes.json().note.backlinks).toHaveLength(1);
    expect(renameRes.json().note.backlinks[0].source_note_id).toBe(noteA.id);

    // Verify Note A's outgoing link is now resolved
    const noteACheck = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/notes/${noteA.id}`
    });
    expect(noteACheck.json().note.outgoing_links[0].target_note_id).toBe(noteBId);

    // Task detail includes linked_notes
    const taskCheck = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/tasks/${taskId}`
    });
    expect(taskCheck.json().task.linked_notes).toHaveLength(1);
    expect(taskCheck.json().task.linked_notes[0].id).toBe(noteA.id);
  });
});
