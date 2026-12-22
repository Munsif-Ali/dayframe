import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { withTransaction } from '../db/connection.js';
import type {
  LinkedTaskSummary,
  NoteBacklink,
  NoteDetail,
  NoteSummary,
  OutgoingNoteLink,
  Tag
} from '../types/domain.js';
import { NotFoundError } from '../utils/errors.js';
import { toSlug } from '../utils/slug.js';
import { extractWikiLinks } from '../utils/wikilink.js';
import { removeSearchEntry, upsertSearchEntry } from './search.service.js';
import { getTagsForNote, setNoteTags } from './tags.service.js';

interface NoteRow {
  id: string;
  project_id: string | null;
  title: string;
  slug: string;
  content: string;
  pinned: number;
  archived: number;
  created_at: string;
  updated_at: string;
  project_name?: string | null;
  project_color?: string | null;
  backlink_count?: number;
  linked_task_count?: number;
}

function hydrateNoteSummary(db: DatabaseSync, row: NoteRow): NoteSummary {
  const tags = getTagsForNote(db, row.id);
  const backlinkCount =
    row.backlink_count !== undefined
      ? Number(row.backlink_count)
      : Number(
          (
            db
              .prepare(
                'SELECT COUNT(*) AS cnt FROM note_links WHERE target_note_id = ?'
              )
              .get(row.id) as { cnt: number }
          ).cnt
        );
  const linkedTaskCount =
    row.linked_task_count !== undefined
      ? Number(row.linked_task_count)
      : Number(
          (
            db
              .prepare('SELECT COUNT(*) AS cnt FROM task_notes WHERE note_id = ?')
              .get(row.id) as { cnt: number }
          ).cnt
        );

  let project: { id: string; name: string; color: string } | null = null;
  if (row.project_id) {
    if (row.project_name !== undefined && row.project_name !== null) {
      project = {
        id: row.project_id,
        name: row.project_name,
        color: row.project_color ?? '#4F46E5'
      };
    } else {
      const proj = db
        .prepare('SELECT id, name, color FROM projects WHERE id = ?')
        .get(row.project_id) as { id: string; name: string; color: string } | undefined;
      if (proj) project = proj;
    }
  }

  return {
    id: row.id,
    project_id: row.project_id,
    title: row.title,
    slug: row.slug,
    content: row.content,
    pinned: row.pinned === 1,
    archived: row.archived === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
    tags,
    project,
    backlink_count: backlinkCount,
    linked_task_count: linkedTaskCount,
    excerpt: row.content.replace(/\s+/g, ' ').trim().slice(0, 160)
  };
}

export function syncNoteLinksForNote(
  db: DatabaseSync,
  noteId: string,
  title: string,
  content: string,
  oldTitle?: string
): void {
  const rawTitles = extractWikiLinks(content);
  const lowerTitle = title.toLowerCase();

  db.prepare('DELETE FROM note_links WHERE source_note_id = ?').run(noteId);

  const findTargetStmt = db.prepare(
    'SELECT id FROM notes WHERE title = ? COLLATE NOCASE AND id != ? LIMIT 1'
  );
  const insertLinkStmt = db.prepare(
    'INSERT INTO note_links (source_note_id, target_note_id, raw_title) VALUES (?, ?, ?)'
  );

  for (const rawTitle of rawTitles) {
    if (rawTitle.toLowerCase() === lowerTitle) {
      continue;
    }
    const target = findTargetStmt.get(rawTitle, noteId) as { id: string } | undefined;
    insertLinkStmt.run(noteId, target ? target.id : null, rawTitle);
  }

  // Resolve incoming links from other notes pointing to this note's current title
  db.prepare(
    'UPDATE note_links SET target_note_id = ? WHERE raw_title = ? COLLATE NOCASE AND source_note_id != ?'
  ).run(noteId, title, noteId);

  // If renamed, re-resolve links that pointed to the old title
  if (oldTitle !== undefined && oldTitle.toLowerCase() !== lowerTitle) {
    const otherTarget = db
      .prepare('SELECT id FROM notes WHERE title = ? COLLATE NOCASE LIMIT 1')
      .get(oldTitle) as { id: string } | undefined;

    if (otherTarget) {
      db.prepare(
        'UPDATE note_links SET target_note_id = ? WHERE raw_title = ? COLLATE NOCASE AND source_note_id != ?'
      ).run(otherTarget.id, oldTitle, otherTarget.id);
      db.prepare(
        'UPDATE note_links SET target_note_id = NULL WHERE raw_title = ? COLLATE NOCASE AND source_note_id = ?'
      ).run(oldTitle, otherTarget.id);
    } else {
      db.prepare(
        'UPDATE note_links SET target_note_id = NULL WHERE raw_title = ? COLLATE NOCASE'
      ).run(oldTitle);
    }
  }
}

export function listNotes(
  db: DatabaseSync,
  filter: {
    projectId?: string;
    tag?: string;
    archived?: boolean;
    pinned?: boolean;
  }
): NoteSummary[] {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  conditions.push('n.archived = ?');
  params.push(filter.archived ? 1 : 0);

  if (filter.projectId) {
    conditions.push('n.project_id = ?');
    params.push(filter.projectId);
  }
  if (filter.pinned !== undefined) {
    conditions.push('n.pinned = ?');
    params.push(filter.pinned ? 1 : 0);
  }
  if (filter.tag) {
    conditions.push(
      `EXISTS (
        SELECT 1 FROM note_tags nt
        JOIN tags tg ON tg.id = nt.tag_id
        WHERE nt.note_id = n.id AND tg.name = ? COLLATE NOCASE
      )`
    );
    params.push(filter.tag);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const rows = db
    .prepare(
      `SELECT
         n.*,
         p.name AS project_name,
         p.color AS project_color,
         (SELECT COUNT(*) FROM note_links nl WHERE nl.target_note_id = n.id) AS backlink_count,
         (SELECT COUNT(*) FROM task_notes tn WHERE tn.note_id = n.id) AS linked_task_count
       FROM notes n
       LEFT JOIN projects p ON p.id = n.project_id
       ${whereClause}
       ORDER BY n.pinned DESC, n.updated_at DESC`
    )
    .all(...params) as unknown as NoteRow[];

  return rows.map((r) => hydrateNoteSummary(db, r));
}

export function getNoteDetailById(db: DatabaseSync, id: string): NoteDetail {
  const row = db
    .prepare(
      `SELECT
         n.*,
         p.name AS project_name,
         p.color AS project_color,
         (SELECT COUNT(*) FROM note_links nl WHERE nl.target_note_id = n.id) AS backlink_count,
         (SELECT COUNT(*) FROM task_notes tn WHERE tn.note_id = n.id) AS linked_task_count
       FROM notes n
       LEFT JOIN projects p ON p.id = n.project_id
       WHERE n.id = ?`
    )
    .get(id) as NoteRow | undefined;

  if (!row) {
    throw new NotFoundError(`Note ${id} not found`);
  }

  const summary = hydrateNoteSummary(db, row);

  const outgoing_links = db
    .prepare(
      `SELECT nl.raw_title, nl.target_note_id, t.title AS target_title
       FROM note_links nl
       LEFT JOIN notes t ON t.id = nl.target_note_id
       WHERE nl.source_note_id = ?
       ORDER BY nl.raw_title COLLATE NOCASE ASC`
    )
    .all(id) as unknown as OutgoingNoteLink[];

  const backlinks = db
    .prepare(
      `SELECT nl.source_note_id, s.title AS source_title, s.updated_at
       FROM note_links nl
       JOIN notes s ON s.id = nl.source_note_id
       WHERE nl.target_note_id = ? AND s.archived = 0
       ORDER BY s.updated_at DESC`
    )
    .all(id) as unknown as NoteBacklink[];

  const linked_tasks = db
    .prepare(
      `SELECT t.id, t.title, t.status, t.priority
       FROM tasks t
       JOIN task_notes tn ON tn.task_id = t.id
       WHERE tn.note_id = ?
       ORDER BY t.updated_at DESC`
    )
    .all(id) as unknown as LinkedTaskSummary[];

  return {
    ...summary,
    outgoing_links,
    backlinks,
    linked_tasks
  };
}

export function createNote(
  db: DatabaseSync,
  input: {
    title: string;
    content: string;
    project_id?: string | null;
    tags: string[];
    pinned: boolean;
    task_id?: string;
  }
): NoteDetail {
  return withTransaction(db, () => {
    if (input.project_id) {
      const proj = db
        .prepare('SELECT id FROM projects WHERE id = ?')
        .get(input.project_id);
      if (!proj) throw new NotFoundError(`Project ${input.project_id} not found`);
    }

    if (input.task_id) {
      const task = db.prepare('SELECT id FROM tasks WHERE id = ?').get(input.task_id);
      if (!task) throw new NotFoundError(`Task ${input.task_id} not found`);
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const slug = toSlug(input.title);

    db.prepare(
      `INSERT INTO notes (id, project_id, title, slug, content, pinned, archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      input.project_id ?? null,
      input.title,
      slug,
      input.content,
      input.pinned ? 1 : 0,
      now,
      now
    );

    const tags = setNoteTags(db, id, input.tags);
    syncNoteLinksForNote(db, id, input.title, input.content);
    upsertSearchEntry(
      db,
      'note',
      id,
      input.title,
      input.content,
      tags.map((t: Tag) => t.name)
    );

    if (input.task_id) {
      db.prepare('INSERT OR IGNORE INTO task_notes (task_id, note_id) VALUES (?, ?)').run(
        input.task_id,
        id
      );
    }

    return getNoteDetailById(db, id);
  });
}

export function updateNote(
  db: DatabaseSync,
  id: string,
  input: {
    title?: string;
    content?: string;
    project_id?: string | null;
    tags?: string[];
    pinned?: boolean;
    archived?: boolean;
  }
): NoteDetail {
  return withTransaction(db, () => {
    const existing = getNoteDetailById(db, id);

    if (input.project_id) {
      const proj = db
        .prepare('SELECT id FROM projects WHERE id = ?')
        .get(input.project_id);
      if (!proj) throw new NotFoundError(`Project ${input.project_id} not found`);
    }

    const now = new Date().toISOString();
    const title = input.title ?? existing.title;
    const slug = input.title !== undefined ? toSlug(title) : existing.slug;
    const content = input.content ?? existing.content;
    const projectId =
      input.project_id !== undefined ? input.project_id : existing.project_id;
    const pinned = input.pinned ?? existing.pinned;
    const archived = input.archived ?? existing.archived;

    db.prepare(
      `UPDATE notes
       SET project_id = ?, title = ?, slug = ?, content = ?, pinned = ?, archived = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      projectId,
      title,
      slug,
      content,
      pinned ? 1 : 0,
      archived ? 1 : 0,
      now,
      id
    );

    const tags =
      input.tags !== undefined ? setNoteTags(db, id, input.tags) : existing.tags;

    syncNoteLinksForNote(db, id, title, content, existing.title);
    upsertSearchEntry(
      db,
      'note',
      id,
      title,
      content,
      tags.map((t) => t.name)
    );

    return getNoteDetailById(db, id);
  });
}

export function deleteNote(db: DatabaseSync, id: string): { deleted: true; id: string } {
  return withTransaction(db, () => {
    getNoteDetailById(db, id);
    db.prepare('DELETE FROM notes WHERE id = ?').run(id);
    removeSearchEntry(db, 'note', id);
    return { deleted: true, id };
  });
}
