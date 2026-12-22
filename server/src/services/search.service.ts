import type { DatabaseSync } from 'node:sqlite';
import type { SearchEntityType, SearchResult } from '../types/domain.js';

export function escapeFtsQuery(rawQuery: string): string {
  const tokens = rawQuery
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/"/g, '').trim())
    .filter((t) => t.length > 0);

  if (tokens.length === 0) return '';
  return tokens.map((t) => `"${t}"*`).join(' ');
}

export function upsertSearchEntry(
  db: DatabaseSync,
  entityType: SearchEntityType,
  entityId: string,
  title: string,
  body: string,
  tags: string[]
): void {
  db.prepare('DELETE FROM search_fts WHERE entity_type = ? AND entity_id = ?').run(
    entityType,
    entityId
  );
  db.prepare(
    'INSERT INTO search_fts (entity_type, entity_id, title, body, tags_text) VALUES (?, ?, ?, ?, ?)'
  ).run(entityType, entityId, title, body, tags.join(' '));
}

export function removeSearchEntry(
  db: DatabaseSync,
  entityType: SearchEntityType,
  entityId: string
): void {
  db.prepare('DELETE FROM search_fts WHERE entity_type = ? AND entity_id = ?').run(
    entityType,
    entityId
  );
}

function makeSnippet(text: string, query?: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  if (!query) return cleaned.slice(0, 140);

  const firstToken = query.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  if (!firstToken) return cleaned.slice(0, 140);

  const idx = cleaned.toLowerCase().indexOf(firstToken);
  if (idx === -1 || idx < 60) {
    return cleaned.slice(0, 140);
  }
  const start = Math.max(0, idx - 40);
  return (start > 0 ? '...' : '') + cleaned.slice(start, start + 140);
}

export interface SearchOptions {
  q?: string;
  type?: 'all' | SearchEntityType;
  tag?: string;
  limit?: number;
}

export function searchWorkspace(db: DatabaseSync, opts: SearchOptions): SearchResult[] {
  const q = opts.q?.trim() ?? '';
  const type = opts.type ?? 'all';
  const tag = opts.tag?.trim() ?? '';
  const limit = opts.limit ?? 30;

  if (!q && !tag) {
    return [];
  }

  const ftsQuery = q ? escapeFtsQuery(q) : '';

  if (q && !ftsQuery && !tag) {
    return [];
  }

  // Empty q + non-empty tag: query tasks and notes directly by exact tag match
  if (!ftsQuery && tag) {
    const results: SearchResult[] = [];

    if (type === 'all' || type === 'task') {
      const taskRows = db
        .prepare(
          `SELECT DISTINCT t.id, t.title, t.description, t.project_id, t.updated_at
           FROM tasks t
           JOIN task_tags tt ON tt.task_id = t.id
           JOIN tags tg ON tg.id = tt.tag_id
           WHERE tg.name = ? COLLATE NOCASE
           ORDER BY t.updated_at DESC
           LIMIT ?`
        )
        .all(tag, limit) as Array<{
        id: string;
        title: string;
        description: string;
        project_id: string | null;
        updated_at: string;
      }>;

      for (const row of taskRows) {
        const tagRows = db
          .prepare(
            'SELECT tg.name FROM tags tg JOIN task_tags tt ON tt.tag_id = tg.id WHERE tt.task_id = ?'
          )
          .all(row.id) as Array<{ name: string }>;
        results.push({
          entity_type: 'task',
          entity_id: row.id,
          title: row.title,
          snippet: makeSnippet(row.description),
          tags: tagRows.map((t) => t.name),
          project_id: row.project_id,
          updated_at: row.updated_at
        });
      }
    }

    if (type === 'all' || type === 'note') {
      const noteRows = db
        .prepare(
          `SELECT DISTINCT n.id, n.title, n.content, n.project_id, n.updated_at
           FROM notes n
           JOIN note_tags nt ON nt.note_id = n.id
           JOIN tags tg ON tg.id = nt.tag_id
           WHERE n.archived = 0 AND tg.name = ? COLLATE NOCASE
           ORDER BY n.updated_at DESC
           LIMIT ?`
        )
        .all(tag, limit) as Array<{
        id: string;
        title: string;
        content: string;
        project_id: string | null;
        updated_at: string;
      }>;

      for (const row of noteRows) {
        const tagRows = db
          .prepare(
            'SELECT tg.name FROM tags tg JOIN note_tags nt ON nt.tag_id = tg.id WHERE nt.note_id = ?'
          )
          .all(row.id) as Array<{ name: string }>;
        results.push({
          entity_type: 'note',
          entity_id: row.id,
          title: row.title,
          snippet: makeSnippet(row.content),
          tags: tagRows.map((t) => t.name),
          project_id: row.project_id,
          updated_at: row.updated_at
        });
      }
    }

    return results
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .slice(0, limit);
  }

  // Non-empty FTS query
  const typeClause = type !== 'all' ? 'AND f.entity_type = ?' : '';
  const ftsSql = `
    SELECT f.entity_type, f.entity_id, f.title, f.body, bm25(search_fts) AS rank
    FROM search_fts f
    WHERE search_fts MATCH ?
    ${typeClause}
    ORDER BY rank ASC
    LIMIT ?
  `;
  const ftsParams =
    type !== 'all' ? [ftsQuery, type, limit * 3] : [ftsQuery, limit * 3];

  const candidates = db.prepare(ftsSql).all(...ftsParams) as Array<{
    entity_type: SearchEntityType;
    entity_id: string;
    title: string;
    body: string;
    rank: number;
  }>;

  const results: SearchResult[] = [];

  for (const cand of candidates) {
    if (results.length >= limit) break;

    if (cand.entity_type === 'project') {
      if (tag) continue; // Projects do not have tags
      const proj = db
        .prepare('SELECT id, archived, updated_at FROM projects WHERE id = ?')
        .get(cand.entity_id) as
        | { id: string; archived: number; updated_at: string }
        | undefined;
      if (!proj || proj.archived === 1) continue;

      results.push({
        entity_type: 'project',
        entity_id: cand.entity_id,
        title: cand.title,
        snippet: makeSnippet(cand.body, q),
        tags: [],
        project_id: cand.entity_id,
        updated_at: proj.updated_at
      });
    } else if (cand.entity_type === 'task') {
      const task = db
        .prepare('SELECT id, project_id, updated_at FROM tasks WHERE id = ?')
        .get(cand.entity_id) as
        | { id: string; project_id: string | null; updated_at: string }
        | undefined;
      if (!task) continue;

      const tagRows = db
        .prepare(
          'SELECT tg.name FROM tags tg JOIN task_tags tt ON tt.tag_id = tg.id WHERE tt.task_id = ?'
        )
        .all(task.id) as Array<{ name: string }>;
      const tagNames = tagRows.map((t) => t.name);

      if (tag && !tagNames.some((n) => n.toLowerCase() === tag.toLowerCase())) {
        continue;
      }

      results.push({
        entity_type: 'task',
        entity_id: task.id,
        title: cand.title,
        snippet: makeSnippet(cand.body, q),
        tags: tagNames,
        project_id: task.project_id,
        updated_at: task.updated_at
      });
    } else if (cand.entity_type === 'note') {
      const note = db
        .prepare('SELECT id, project_id, archived, updated_at FROM notes WHERE id = ?')
        .get(cand.entity_id) as
        | { id: string; project_id: string | null; archived: number; updated_at: string }
        | undefined;
      if (!note || note.archived === 1) continue;

      const tagRows = db
        .prepare(
          'SELECT tg.name FROM tags tg JOIN note_tags nt ON nt.tag_id = tg.id WHERE nt.note_id = ?'
        )
        .all(note.id) as Array<{ name: string }>;
      const tagNames = tagRows.map((t) => t.name);

      if (tag && !tagNames.some((n) => n.toLowerCase() === tag.toLowerCase())) {
        continue;
      }

      results.push({
        entity_type: 'note',
        entity_id: note.id,
        title: cand.title,
        snippet: makeSnippet(cand.body, q),
        tags: tagNames,
        project_id: note.project_id,
        updated_at: note.updated_at
      });
    }
  }

  return results;
}
