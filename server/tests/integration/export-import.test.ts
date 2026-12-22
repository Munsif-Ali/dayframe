import JSZip from 'jszip';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type TestContext, createTestApp } from '../helpers/test-app.js';

describe('Export & Import Integration', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('exports JSON, wipes/restores in replace and merge modes, and rejects malformed JSON', async () => {
    const projRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/projects',
      payload: { name: 'Backup Proj' }
    });
    const projectId = projRes.json().project.id;

    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: { title: 'Task 1', project_id: projectId, tags: ['tagA'] }
    });
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/notes',
      payload: { title: 'Note One', content: 'Hello [[Note Two]]', tags: ['tagA'] }
    });

    const exportRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/export/json'
    });
    expect(exportRes.statusCode).toBe(200);
    const backup = exportRes.json();
    expect(backup.schema_version).toBe(1);
    expect(backup.projects).toHaveLength(1);
    expect(backup.tasks).toHaveLength(1);
    expect(backup.notes).toHaveLength(1);

    // Replace import into fresh state
    const replaceRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/import/json',
      payload: { mode: 'replace', data: backup }
    });
    expect(replaceRes.statusCode).toBe(200);
    expect(replaceRes.json().summary.projects.imported).toBe(1);
    expect(replaceRes.json().summary.tasks.imported).toBe(1);

    // Merge import same data -> skipped
    const mergeRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/import/json',
      payload: { mode: 'merge', data: backup }
    });
    expect(mergeRes.statusCode).toBe(200);
    expect(mergeRes.json().summary.projects.skipped).toBe(1);

    // Malformed import -> 422
    const badRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/import/json',
      payload: { mode: 'invalid', data: { tasks: 'not-an-array' } }
    });
    expect(badRes.statusCode).toBe(422);
    expect(badRes.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('exports Markdown ZIP with YAML frontmatter and disambiguates duplicate slugs', async () => {
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/notes',
      payload: { title: 'Weekly Review', content: 'Body 1', tags: ['journal'] }
    });
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/notes',
      payload: { title: 'Weekly Review!', content: 'Body 2' }
    });

    const zipRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/export/markdown'
    });
    expect(zipRes.statusCode).toBe(200);
    expect(zipRes.headers['content-type']).toBe('application/zip');

    const zip = await JSZip.loadAsync(zipRes.rawPayload);
    const filenames = Object.keys(zip.files).sort();
    expect(filenames).toEqual(['weekly-review-2.md', 'weekly-review.md']);

    const firstContent = await zip.file('weekly-review.md')!.async('string');
    expect(firstContent).toContain('title: "Weekly Review"');
    expect(firstContent).toContain('tags: ["journal"]');
  });
});
