import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { withTransaction } from '../db/connection.js';
import type {
  NoteSummary,
  Subtask,
  Tag,
  TaskDetail,
  TaskPriority,
  TaskStatus,
  TaskWithLinkedNotes
} from '../types/domain.js';
import { getLocalDayUtcBounds, getLocalTodayDate } from '../utils/date.js';
import { NotFoundError } from '../utils/errors.js';
import { removeSearchEntry, upsertSearchEntry } from './search.service.js';
import { getTagsForNote, getTagsForTask, setTaskTags } from './tags.service.js';

interface TaskRow {
  id: string;
  project_id: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  scheduled_date: string | null;
  estimated_minutes: number | null;
  actual_focus_minutes: number;
  sort_order: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  project_name?: string | null;
  project_color?: string | null;
  note_count?: number;
}

interface SubtaskRow {
  id: string;
  task_id: string;
  title: string;
  completed: number;
  sort_order: number;
  created_at: string;
}

function mapSubtask(row: SubtaskRow): Subtask {
  return {
    id: row.id,
    task_id: row.task_id,
    title: row.title,
    completed: row.completed === 1,
    sort_order: row.sort_order,
    created_at: row.created_at
  };
}

function hydrateTaskDetail(db: DatabaseSync, row: TaskRow): TaskDetail {
  const tags = getTagsForTask(db, row.id);
  const subtaskRows = db
    .prepare('SELECT * FROM subtasks WHERE task_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(row.id) as unknown as SubtaskRow[];

  const noteCountRow =
    row.note_count !== undefined
      ? { cnt: row.note_count }
      : (db
          .prepare('SELECT COUNT(*) AS cnt FROM task_notes WHERE task_id = ?')
          .get(row.id) as { cnt: number });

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
    description: row.description,
    status: row.status,
    priority: row.priority,
    due_date: row.due_date,
    scheduled_date: row.scheduled_date,
    estimated_minutes: row.estimated_minutes,
    actual_focus_minutes: row.actual_focus_minutes,
    sort_order: row.sort_order,
    completed_at: row.completed_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    tags,
    subtasks: subtaskRows.map(mapSubtask),
    project,
    note_count: Number(noteCountRow.cnt ?? 0)
  };
}

export interface ListTasksFilter {
  view: 'today' | 'inbox' | 'upcoming' | 'all';
  today?: string;
  tzOffsetMinutes: number;
  projectId?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  tag?: string;
  sort: 'sort_order' | 'priority' | 'due_date' | 'created_at';
}

export function listTasks(db: DatabaseSync, filter: ListTasksFilter): TaskDetail[] {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  const today = filter.today ?? getLocalTodayDate(filter.tzOffsetMinutes);

  if (filter.view === 'today') {
    const { startUtc, endUtc } = getLocalDayUtcBounds(today, filter.tzOffsetMinutes);
    conditions.push(
      `(t.scheduled_date = ? OR (t.due_date <= ? AND t.status != 'done') OR (t.status = 'done' AND t.completed_at >= ? AND t.completed_at < ?))`
    );
    params.push(today, today, startUtc, endUtc);
  } else if (filter.view === 'inbox') {
    conditions.push(
      `t.status != 'done' AND t.project_id IS NULL AND t.scheduled_date IS NULL`
    );
  } else if (filter.view === 'upcoming') {
    conditions.push(`t.status != 'done' AND (t.due_date > ? OR t.scheduled_date > ?)`);
    params.push(today, today);
  }

  if (filter.projectId) {
    conditions.push('t.project_id = ?');
    params.push(filter.projectId);
  }
  if (filter.status) {
    conditions.push('t.status = ?');
    params.push(filter.status);
  }
  if (filter.priority) {
    conditions.push('t.priority = ?');
    params.push(filter.priority);
  }
  if (filter.tag) {
    conditions.push(
      `EXISTS (
        SELECT 1 FROM task_tags tt
        JOIN tags tg ON tg.id = tt.tag_id
        WHERE tt.task_id = t.id AND tg.name = ? COLLATE NOCASE
      )`
    );
    params.push(filter.tag);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let orderBy = 't.sort_order ASC, t.created_at ASC';
  if (filter.sort === 'priority') {
    orderBy = `CASE t.priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC, t.sort_order ASC`;
  } else if (filter.sort === 'due_date') {
    orderBy = 't.due_date IS NULL ASC, t.due_date ASC, t.sort_order ASC';
  } else if (filter.sort === 'created_at') {
    orderBy = 't.created_at DESC';
  }

  const rows = db
    .prepare(
      `SELECT
         t.*,
         p.name AS project_name,
         p.color AS project_color,
         (SELECT COUNT(*) FROM task_notes tn WHERE tn.task_id = t.id) AS note_count
       FROM tasks t
       LEFT JOIN projects p ON p.id = t.project_id
       ${whereClause}
       ORDER BY ${orderBy}`
    )
    .all(...params) as unknown as TaskRow[];

  return rows.map((row) => hydrateTaskDetail(db, row));
}

export function getTaskDetailById(db: DatabaseSync, id: string): TaskDetail {
  const row = db
    .prepare(
      `SELECT
         t.*,
         p.name AS project_name,
         p.color AS project_color,
         (SELECT COUNT(*) FROM task_notes tn WHERE tn.task_id = t.id) AS note_count
       FROM tasks t
       LEFT JOIN projects p ON p.id = t.project_id
       WHERE t.id = ?`
    )
    .get(id) as TaskRow | undefined;

  if (!row) {
    throw new NotFoundError(`Task ${id} not found`);
  }

  return hydrateTaskDetail(db, row);
}

export function getTaskWithLinkedNotes(
  db: DatabaseSync,
  id: string
): TaskWithLinkedNotes {
  const detail = getTaskDetailById(db, id);

  const noteRows = db
    .prepare(
      `SELECT
         n.*,
         p.name AS project_name,
         p.color AS project_color,
         (SELECT COUNT(*) FROM note_links nl WHERE nl.target_note_id = n.id) AS backlink_count,
         (SELECT COUNT(*) FROM task_notes tn2 WHERE tn2.note_id = n.id) AS linked_task_count
       FROM notes n
       JOIN task_notes tn ON tn.note_id = n.id
       LEFT JOIN projects p ON p.id = n.project_id
       WHERE tn.task_id = ?
       ORDER BY n.updated_at DESC`
    )
    .all(id) as unknown as Array<{
    id: string;
    project_id: string | null;
    title: string;
    slug: string;
    content: string;
    pinned: number;
    archived: number;
    created_at: string;
    updated_at: string;
    project_name: string | null;
    project_color: string | null;
    backlink_count: number;
    linked_task_count: number;
  }>;

  const linked_notes: NoteSummary[] = noteRows.map((nr) => ({
    id: nr.id,
    project_id: nr.project_id,
    title: nr.title,
    slug: nr.slug,
    content: nr.content,
    pinned: nr.pinned === 1,
    archived: nr.archived === 1,
    created_at: nr.created_at,
    updated_at: nr.updated_at,
    tags: getTagsForNote(db, nr.id),
    project: nr.project_id
      ? {
          id: nr.project_id,
          name: nr.project_name ?? '',
          color: nr.project_color ?? '#4F46E5'
        }
      : null,
    backlink_count: Number(nr.backlink_count ?? 0),
    linked_task_count: Number(nr.linked_task_count ?? 0),
    excerpt: nr.content.replace(/\s+/g, ' ').trim().slice(0, 160)
  }));

  return {
    ...detail,
    linked_notes
  };
}

function assertProjectExists(db: DatabaseSync, projectId: string | null | undefined): void {
  if (!projectId) return;
  const row = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
  if (!row) {
    throw new NotFoundError(`Project ${projectId} not found`);
  }
}

export function createTask(
  db: DatabaseSync,
  input: {
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    due_date?: string | null;
    scheduled_date?: string | null;
    estimated_minutes?: number | null;
    project_id?: string | null;
    tags: string[];
  }
): TaskDetail {
  return withTransaction(db, () => {
    assertProjectExists(db, input.project_id);

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const completedAt = input.status === 'done' ? now : null;
    const maxOrderRow = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM tasks')
      .get() as { max_order: number };
    const sortOrder = Number(maxOrderRow.max_order) + 1;

    db.prepare(
      `INSERT INTO tasks (
         id, project_id, title, description, status, priority,
         due_date, scheduled_date, estimated_minutes, actual_focus_minutes,
         sort_order, completed_at, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`
    ).run(
      id,
      input.project_id ?? null,
      input.title,
      input.description,
      input.status,
      input.priority,
      input.due_date ?? null,
      input.scheduled_date ?? null,
      input.estimated_minutes ?? null,
      sortOrder,
      completedAt,
      now,
      now
    );

    const tags = setTaskTags(db, id, input.tags);
    upsertSearchEntry(
      db,
      'task',
      id,
      input.title,
      input.description,
      tags.map((t: Tag) => t.name)
    );

    return getTaskDetailById(db, id);
  });
}

export function updateTask(
  db: DatabaseSync,
  id: string,
  input: {
    title?: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    due_date?: string | null;
    scheduled_date?: string | null;
    estimated_minutes?: number | null;
    project_id?: string | null;
    sort_order?: number;
    tags?: string[];
  }
): TaskDetail {
  return withTransaction(db, () => {
    const existing = getTaskDetailById(db, id);
    if (input.project_id !== undefined) {
      assertProjectExists(db, input.project_id);
    }

    const now = new Date().toISOString();
    const title = input.title ?? existing.title;
    const description = input.description ?? existing.description;
    const status = input.status ?? existing.status;
    const priority = input.priority ?? existing.priority;
    const dueDate = input.due_date !== undefined ? input.due_date : existing.due_date;
    const scheduledDate =
      input.scheduled_date !== undefined ? input.scheduled_date : existing.scheduled_date;
    const estimatedMinutes =
      input.estimated_minutes !== undefined
        ? input.estimated_minutes
        : existing.estimated_minutes;
    const projectId =
      input.project_id !== undefined ? input.project_id : existing.project_id;
    const sortOrder = input.sort_order ?? existing.sort_order;

    let completedAt = existing.completed_at;
    if (status === 'done' && existing.status !== 'done') {
      completedAt = existing.completed_at ?? now;
    } else if (status !== 'done') {
      completedAt = null;
    }

    db.prepare(
      `UPDATE tasks
       SET project_id = ?, title = ?, description = ?, status = ?, priority = ?,
           due_date = ?, scheduled_date = ?, estimated_minutes = ?,
           sort_order = ?, completed_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      projectId,
      title,
      description,
      status,
      priority,
      dueDate,
      scheduledDate,
      estimatedMinutes,
      sortOrder,
      completedAt,
      now,
      id
    );

    const tags =
      input.tags !== undefined ? setTaskTags(db, id, input.tags) : existing.tags;

    upsertSearchEntry(
      db,
      'task',
      id,
      title,
      description,
      tags.map((t) => t.name)
    );

    return getTaskDetailById(db, id);
  });
}

export function deleteTask(db: DatabaseSync, id: string): { deleted: true; id: string } {
  return withTransaction(db, () => {
    getTaskDetailById(db, id);
    db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
    removeSearchEntry(db, 'task', id);
    return { deleted: true, id };
  });
}

export function reorderTasks(
  db: DatabaseSync,
  items: Array<{ id: string; sort_order: number; status?: TaskStatus }>
): { updated: number } {
  return withTransaction(db, () => {
    const now = new Date().toISOString();
    let updated = 0;

    for (const item of items) {
      const existing = db
        .prepare('SELECT id, status, completed_at FROM tasks WHERE id = ?')
        .get(item.id) as
        | { id: string; status: TaskStatus; completed_at: string | null }
        | undefined;
      if (!existing) {
        throw new NotFoundError(`Task ${item.id} not found`);
      }

      const nextStatus = item.status ?? existing.status;
      let completedAt = existing.completed_at;
      if (nextStatus === 'done' && existing.status !== 'done') {
        completedAt = existing.completed_at ?? now;
      } else if (nextStatus !== 'done') {
        completedAt = null;
      }

      db.prepare(
        `UPDATE tasks
         SET sort_order = ?, status = ?, completed_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(item.sort_order, nextStatus, completedAt, now, item.id);
      updated += 1;
    }

    return { updated };
  });
}

export function createSubtask(
  db: DatabaseSync,
  taskId: string,
  title: string
): Subtask {
  return withTransaction(db, () => {
    getTaskDetailById(db, taskId);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const maxOrderRow = db
      .prepare(
        'SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM subtasks WHERE task_id = ?'
      )
      .get(taskId) as { max_order: number };
    const sortOrder = Number(maxOrderRow.max_order) + 1;

    db.prepare(
      `INSERT INTO subtasks (id, task_id, title, completed, sort_order, created_at)
       VALUES (?, ?, ?, 0, ?, ?)`
    ).run(id, taskId, title, sortOrder, now);

    const row = db
      .prepare('SELECT * FROM subtasks WHERE id = ?')
      .get(id) as unknown as SubtaskRow;
    return mapSubtask(row);
  });
}

export function updateSubtask(
  db: DatabaseSync,
  taskId: string,
  subtaskId: string,
  input: { title?: string; completed?: boolean; sort_order?: number }
): Subtask {
  return withTransaction(db, () => {
    const existing = db
      .prepare('SELECT * FROM subtasks WHERE id = ? AND task_id = ?')
      .get(subtaskId, taskId) as unknown as SubtaskRow | undefined;
    if (!existing) {
      throw new NotFoundError(`Subtask ${subtaskId} not found for task ${taskId}`);
    }

    const title = input.title ?? existing.title;
    const completed =
      input.completed !== undefined ? (input.completed ? 1 : 0) : existing.completed;
    const sortOrder = input.sort_order ?? existing.sort_order;

    db.prepare(
      'UPDATE subtasks SET title = ?, completed = ?, sort_order = ? WHERE id = ? AND task_id = ?'
    ).run(title, completed, sortOrder, subtaskId, taskId);

    const updated = db
      .prepare('SELECT * FROM subtasks WHERE id = ?')
      .get(subtaskId) as unknown as SubtaskRow;
    return mapSubtask(updated);
  });
}

export function deleteSubtask(
  db: DatabaseSync,
  taskId: string,
  subtaskId: string
): { deleted: true } {
  return withTransaction(db, () => {
    const result = db
      .prepare('DELETE FROM subtasks WHERE id = ? AND task_id = ?')
      .run(subtaskId, taskId);
    if (result.changes === 0) {
      throw new NotFoundError(`Subtask ${subtaskId} not found for task ${taskId}`);
    }
    return { deleted: true };
  });
}

export function linkNoteToTask(
  db: DatabaseSync,
  taskId: string,
  noteId: string
): { linked: true } {
  return withTransaction(db, () => {
    const task = db.prepare('SELECT id FROM tasks WHERE id = ?').get(taskId);
    if (!task) throw new NotFoundError(`Task ${taskId} not found`);

    const note = db.prepare('SELECT id FROM notes WHERE id = ?').get(noteId);
    if (!note) throw new NotFoundError(`Note ${noteId} not found`);

    db.prepare('INSERT OR IGNORE INTO task_notes (task_id, note_id) VALUES (?, ?)').run(
      taskId,
      noteId
    );
    return { linked: true };
  });
}

export function unlinkNoteFromTask(
  db: DatabaseSync,
  taskId: string,
  noteId: string
): { linked: false } {
  return withTransaction(db, () => {
    db.prepare('DELETE FROM task_notes WHERE task_id = ? AND note_id = ?').run(
      taskId,
      noteId
    );
    return { linked: false };
  });
}
