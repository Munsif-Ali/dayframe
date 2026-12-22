import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Tag } from '../types/domain.js';

export function upsertTags(db: DatabaseSync, tagNames: string[]): Tag[] {
  const seen = new Set<string>();
  const uniqueNames: string[] = [];

  for (const raw of tagNames) {
    const name = raw.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueNames.push(name);
  }

  const selectStmt = db.prepare(
    'SELECT id, name, color, created_at FROM tags WHERE name = ? COLLATE NOCASE'
  );
  const insertStmt = db.prepare(
    'INSERT INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)'
  );

  const result: Tag[] = [];
  const now = new Date().toISOString();

  for (const name of uniqueNames) {
    const existing = selectStmt.get(name) as Tag | undefined;
    if (existing) {
      result.push(existing);
    } else {
      const id = crypto.randomUUID();
      insertStmt.run(id, name, '#64748B', now);
      result.push({ id, name, color: '#64748B', created_at: now });
    }
  }

  return result;
}

export function setTaskTags(db: DatabaseSync, taskId: string, tagNames: string[]): Tag[] {
  db.prepare('DELETE FROM task_tags WHERE task_id = ?').run(taskId);
  const tags = upsertTags(db, tagNames);
  const insertStmt = db.prepare(
    'INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)'
  );
  for (const tag of tags) {
    insertStmt.run(taskId, tag.id);
  }
  return tags;
}

export function setNoteTags(db: DatabaseSync, noteId: string, tagNames: string[]): Tag[] {
  db.prepare('DELETE FROM note_tags WHERE note_id = ?').run(noteId);
  const tags = upsertTags(db, tagNames);
  const insertStmt = db.prepare(
    'INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)'
  );
  for (const tag of tags) {
    insertStmt.run(noteId, tag.id);
  }
  return tags;
}

export function getTagsForTask(db: DatabaseSync, taskId: string): Tag[] {
  return db
    .prepare(
      `SELECT tg.id, tg.name, tg.color, tg.created_at
       FROM tags tg
       JOIN task_tags tt ON tt.tag_id = tg.id
       WHERE tt.task_id = ?
       ORDER BY tg.name COLLATE NOCASE ASC`
    )
    .all(taskId) as unknown as Tag[];
}

export function getTagsForNote(db: DatabaseSync, noteId: string): Tag[] {
  return db
    .prepare(
      `SELECT tg.id, tg.name, tg.color, tg.created_at
       FROM tags tg
       JOIN note_tags nt ON nt.tag_id = tg.id
       WHERE nt.note_id = ?
       ORDER BY tg.name COLLATE NOCASE ASC`
    )
    .all(noteId) as unknown as Tag[];
}
