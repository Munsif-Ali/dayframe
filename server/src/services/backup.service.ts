import type { DatabaseSync } from 'node:sqlite';
import JSZip from 'jszip';
import { withTransaction } from '../db/connection.js';
import type { BackupPayload } from '../schemas/backup.js';
import { toSlug } from '../utils/slug.js';
import { syncNoteLinksForNote } from './notes.service.js';
import { upsertSearchEntry } from './search.service.js';

export function exportJsonBackup(db: DatabaseSync): Record<string, unknown> {
  const projects = (
    db.prepare('SELECT * FROM projects ORDER BY created_at ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((p) => ({ ...p, archived: p.archived === 1 }));

  const tasks = db.prepare('SELECT * FROM tasks ORDER BY created_at ASC').all();

  const subtasks = (
    db.prepare('SELECT * FROM subtasks ORDER BY created_at ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((s) => ({ ...s, completed: s.completed === 1 }));

  const tags = db.prepare('SELECT * FROM tags ORDER BY created_at ASC').all();
  const task_tags = db.prepare('SELECT * FROM task_tags').all();

  const notes = (
    db.prepare('SELECT * FROM notes ORDER BY created_at ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((n) => ({
    ...n,
    pinned: n.pinned === 1,
    archived: n.archived === 1
  }));

  const note_tags = db.prepare('SELECT * FROM note_tags').all();
  const note_links = db.prepare('SELECT * FROM note_links').all();
  const task_notes = db.prepare('SELECT * FROM task_notes').all();
  const focus_sessions = db
    .prepare('SELECT * FROM focus_sessions ORDER BY started_at ASC')
    .all();

  const settingsRows = db
    .prepare('SELECT key, value, updated_at FROM settings')
    .all() as Array<{ key: string; value: string; updated_at: string }>;
  const settings = settingsRows.map((row) => {
    let parsed: unknown = row.value;
    try {
      parsed = JSON.parse(row.value);
    } catch {
      // keep raw
    }
    return { key: row.key, value: parsed, updated_at: row.updated_at };
  });

  return {
    schema_version: 1,
    exported_at: new Date().toISOString(),
    projects,
    tasks,
    subtasks,
    tags,
    task_tags,
    notes,
    note_tags,
    note_links,
    task_notes,
    focus_sessions,
    settings
  };
}

function yamlEscape(value: string): string {
  return JSON.stringify(value);
}

export async function exportMarkdownZip(db: DatabaseSync): Promise<Buffer> {
  const zip = new JSZip();

  const notes = db
    .prepare(
      `SELECT n.id, n.title, n.slug, n.content, n.created_at, n.updated_at, p.name AS project_name
       FROM notes n
       LEFT JOIN projects p ON p.id = n.project_id
       ORDER BY n.created_at ASC`
    )
    .all() as Array<{
    id: string;
    title: string;
    slug: string;
    content: string;
    created_at: string;
    updated_at: string;
    project_name: string | null;
  }>;

  const usedFilenames = new Set<string>();

  for (const note of notes) {
    const tagRows = db
      .prepare(
        'SELECT tg.name FROM tags tg JOIN note_tags nt ON nt.tag_id = tg.id WHERE nt.note_id = ? ORDER BY tg.name ASC'
      )
      .all(note.id) as Array<{ name: string }>;

    const baseSlug = toSlug(note.slug || note.title);
    let filename = `${baseSlug}.md`;
    let counter = 2;
    while (usedFilenames.has(filename.toLowerCase())) {
      filename = `${baseSlug}-${counter}.md`;
      counter += 1;
    }
    usedFilenames.add(filename.toLowerCase());

    const frontmatterLines = [
      '---',
      `title: ${yamlEscape(note.title)}`,
      `tags: [${tagRows.map((t) => yamlEscape(t.name)).join(', ')}]`,
      `project: ${note.project_name ? yamlEscape(note.project_name) : 'null'}`,
      `created_at: ${yamlEscape(note.created_at)}`,
      `updated_at: ${yamlEscape(note.updated_at)}`,
      '---',
      ''
    ];

    zip.file(filename, frontmatterLines.join('\n') + note.content);
  }

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export interface ImportSummary {
  mode: 'replace' | 'merge';
  summary: {
    projects: { imported: number; skipped: number };
    tasks: { imported: number; skipped: number };
    notes: { imported: number; skipped: number };
    focus_sessions: { imported: number; skipped: number };
  };
}

export function importJsonBackup(
  db: DatabaseSync,
  mode: 'replace' | 'merge',
  data: BackupPayload
): ImportSummary {
  return withTransaction(db, () => {
    const summary = {
      projects: { imported: 0, skipped: 0 },
      tasks: { imported: 0, skipped: 0 },
      notes: { imported: 0, skipped: 0 },
      focus_sessions: { imported: 0, skipped: 0 }
    };

    if (mode === 'replace') {
      db.exec(`
        DELETE FROM task_notes;
        DELETE FROM note_links;
        DELETE FROM note_tags;
        DELETE FROM task_tags;
        DELETE FROM subtasks;
        DELETE FROM focus_sessions;
        DELETE FROM notes;
        DELETE FROM tasks;
        DELETE FROM tags;
        DELETE FROM projects;
        DELETE FROM settings;
        DELETE FROM search_fts;
      `);
    }

    const insertVerb = mode === 'merge' ? 'INSERT OR IGNORE' : 'INSERT';

    // 1. Projects
    const insertProj = db.prepare(
      `${insertVerb} INTO projects (id, name, description, color, archived, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const p of data.projects) {
      const res = insertProj.run(
        p.id,
        p.name,
        p.description,
        p.color,
        p.archived ? 1 : 0,
        p.sort_order,
        p.created_at,
        p.updated_at
      );
      if (res.changes > 0) summary.projects.imported += 1;
      else summary.projects.skipped += 1;
    }

    // 2. Tasks
    const insertTask = db.prepare(
      `${insertVerb} INTO tasks (
         id, project_id, title, description, status, priority,
         due_date, scheduled_date, estimated_minutes, actual_focus_minutes,
         sort_order, completed_at, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const t of data.tasks) {
      const res = insertTask.run(
        t.id,
        t.project_id,
        t.title,
        t.description,
        t.status,
        t.priority,
        t.due_date,
        t.scheduled_date,
        t.estimated_minutes,
        t.actual_focus_minutes,
        t.sort_order,
        t.completed_at,
        t.created_at,
        t.updated_at
      );
      if (res.changes > 0) summary.tasks.imported += 1;
      else summary.tasks.skipped += 1;
    }

    // 3. Subtasks
    const insertSubtask = db.prepare(
      `${insertVerb} INTO subtasks (id, task_id, title, completed, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const s of data.subtasks) {
      insertSubtask.run(
        s.id,
        s.task_id,
        s.title,
        s.completed ? 1 : 0,
        s.sort_order,
        s.created_at
      );
    }

    // 4. Notes
    const insertNote = db.prepare(
      `${insertVerb} INTO notes (id, project_id, title, slug, content, pinned, archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const n of data.notes) {
      const res = insertNote.run(
        n.id,
        n.project_id,
        n.title,
        n.slug,
        n.content,
        n.pinned ? 1 : 0,
        n.archived ? 1 : 0,
        n.created_at,
        n.updated_at
      );
      if (res.changes > 0) summary.notes.imported += 1;
      else summary.notes.skipped += 1;
    }

    // 5. Tags with collision remapping
    const tagIdMap = new Map<string, string>();
    const findTagByName = db.prepare(
      'SELECT id FROM tags WHERE name = ? COLLATE NOCASE'
    );
    const insertTag = db.prepare(
      'INSERT OR IGNORE INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)'
    );
    for (const tg of data.tags) {
      const existing = findTagByName.get(tg.name) as { id: string } | undefined;
      if (existing) {
        tagIdMap.set(tg.id, existing.id);
      } else {
        insertTag.run(tg.id, tg.name, tg.color, tg.created_at);
        tagIdMap.set(tg.id, tg.id);
      }
    }

    // 6. task_tags (remapped)
    const insertTaskTag = db.prepare(
      'INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)'
    );
    for (const tt of data.task_tags) {
      const mappedTagId = tagIdMap.get(tt.tag_id) ?? tt.tag_id;
      insertTaskTag.run(tt.task_id, mappedTagId);
    }

    // 7. note_tags (remapped)
    const insertNoteTag = db.prepare(
      'INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)'
    );
    for (const nt of data.note_tags) {
      const mappedTagId = tagIdMap.get(nt.tag_id) ?? nt.tag_id;
      insertNoteTag.run(nt.note_id, mappedTagId);
    }

    // 8. task_notes
    const insertTaskNote = db.prepare(
      'INSERT OR IGNORE INTO task_notes (task_id, note_id) VALUES (?, ?)'
    );
    for (const tn of data.task_notes) {
      insertTaskNote.run(tn.task_id, tn.note_id);
    }

    // 9. focus_sessions with active-timer normalization
    const insertFocus = db.prepare(
      `${insertVerb} INTO focus_sessions (
         id, task_id, project_id, mode, planned_minutes, actual_seconds,
         status, started_at, last_resumed_at, paused_at, ended_at, notes, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const nowIso = new Date().toISOString();
    let keptActiveInReplace = false;

    for (const fs of data.focus_sessions) {
      let status = fs.status;
      let lastResumedAt = fs.last_resumed_at;
      let endedAt = fs.ended_at;

      if (status === 'running' || status === 'paused') {
        if (mode === 'merge' || keptActiveInReplace) {
          status = 'cancelled';
          lastResumedAt = null;
          endedAt = endedAt ?? nowIso;
        } else {
          keptActiveInReplace = true;
        }
      }

      const res = insertFocus.run(
        fs.id,
        fs.task_id,
        fs.project_id,
        fs.mode,
        fs.planned_minutes,
        fs.actual_seconds,
        status,
        fs.started_at,
        lastResumedAt,
        fs.paused_at,
        endedAt,
        fs.notes,
        fs.created_at
      );
      if (res.changes > 0) summary.focus_sessions.imported += 1;
      else summary.focus_sessions.skipped += 1;
    }

    // 10. settings
    const insertSetting = db.prepare(
      `${insertVerb} INTO settings (key, value, updated_at) VALUES (?, ?, ?)`
    );
    if (Array.isArray(data.settings)) {
      for (const s of data.settings) {
        insertSetting.run(
          s.key,
          typeof s.value === 'string' ? s.value : JSON.stringify(s.value),
          s.updated_at ?? nowIso
        );
      }
    } else {
      for (const [key, value] of Object.entries(data.settings)) {
        insertSetting.run(key, JSON.stringify(value), nowIso);
      }
    }

    // 11. Rebuild note_links and search_fts from all persisted entities
    db.exec('DELETE FROM note_links; DELETE FROM search_fts;');

    const allProjects = db
      .prepare('SELECT id, name, description FROM projects')
      .all() as Array<{ id: string; name: string; description: string }>;
    for (const p of allProjects) {
      upsertSearchEntry(db, 'project', p.id, p.name, p.description, []);
    }

    const allTasks = db
      .prepare('SELECT id, title, description FROM tasks')
      .all() as Array<{ id: string; title: string; description: string }>;
    for (const t of allTasks) {
      const tagRows = db
        .prepare(
          'SELECT tg.name FROM tags tg JOIN task_tags tt ON tt.tag_id = tg.id WHERE tt.task_id = ?'
        )
        .all(t.id) as Array<{ name: string }>;
      upsertSearchEntry(
        db,
        'task',
        t.id,
        t.title,
        t.description,
        tagRows.map((r) => r.name)
      );
    }

    const allNotes = db
      .prepare('SELECT id, title, content FROM notes')
      .all() as Array<{ id: string; title: string; content: string }>;
    for (const n of allNotes) {
      syncNoteLinksForNote(db, n.id, n.title, n.content);
      const tagRows = db
        .prepare(
          'SELECT tg.name FROM tags tg JOIN note_tags nt ON nt.tag_id = tg.id WHERE nt.note_id = ?'
        )
        .all(n.id) as Array<{ name: string }>;
      upsertSearchEntry(
        db,
        'note',
        n.id,
        n.title,
        n.content,
        tagRows.map((r) => r.name)
      );
    }

    return { mode, summary };
  });
}
