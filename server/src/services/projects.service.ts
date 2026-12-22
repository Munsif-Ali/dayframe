import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { withTransaction } from '../db/connection.js';
import type { Project, ProjectWithCounts } from '../types/domain.js';
import { NotFoundError } from '../utils/errors.js';
import { removeSearchEntry, upsertSearchEntry } from './search.service.js';

interface ProjectRow {
  id: string;
  name: string;
  description: string;
  color: string;
  archived: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
  active_task_count?: number;
  note_count?: number;
}

function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    color: row.color,
    archived: row.archived === 1,
    sort_order: row.sort_order,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

export function listProjects(
  db: DatabaseSync,
  includeArchived = false
): ProjectWithCounts[] {
  const whereClause = includeArchived ? '' : 'WHERE p.archived = 0';
  const rows = db
    .prepare(
      `SELECT
         p.*,
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status != 'done') AS active_task_count,
         (SELECT COUNT(*) FROM notes n WHERE n.project_id = p.id AND n.archived = 0) AS note_count
       FROM projects p
       ${whereClause}
       ORDER BY p.archived ASC, p.sort_order ASC, p.created_at ASC`
    )
    .all() as unknown as ProjectRow[];

  return rows.map((r) => ({
    ...mapProject(r),
    active_task_count: Number(r.active_task_count ?? 0),
    note_count: Number(r.note_count ?? 0)
  }));
}

export function getProjectById(db: DatabaseSync, id: string): Project {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as
    | ProjectRow
    | undefined;
  if (!row) {
    throw new NotFoundError(`Project ${id} not found`);
  }
  return mapProject(row);
}

export function createProject(
  db: DatabaseSync,
  input: { name: string; description: string; color: string }
): Project {
  return withTransaction(db, () => {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const maxOrderRow = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM projects')
      .get() as { max_order: number };
    const sortOrder = Number(maxOrderRow.max_order) + 1;

    db.prepare(
      `INSERT INTO projects (id, name, description, color, archived, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?)`
    ).run(id, input.name, input.description, input.color, sortOrder, now, now);

    upsertSearchEntry(db, 'project', id, input.name, input.description, []);

    return getProjectById(db, id);
  });
}

export function updateProject(
  db: DatabaseSync,
  id: string,
  input: {
    name?: string;
    description?: string;
    color?: string;
    archived?: boolean;
    sort_order?: number;
  }
): Project {
  return withTransaction(db, () => {
    const existing = getProjectById(db, id);
    const now = new Date().toISOString();

    const name = input.name ?? existing.name;
    const description = input.description ?? existing.description;
    const color = input.color ?? existing.color;
    const archived = input.archived ?? existing.archived;
    const sort_order = input.sort_order ?? existing.sort_order;

    db.prepare(
      `UPDATE projects
       SET name = ?, description = ?, color = ?, archived = ?, sort_order = ?, updated_at = ?
       WHERE id = ?`
    ).run(name, description, color, archived ? 1 : 0, sort_order, now, id);

    upsertSearchEntry(db, 'project', id, name, description, []);

    return getProjectById(db, id);
  });
}

export function deleteProject(db: DatabaseSync, id: string): { deleted: true; id: string } {
  return withTransaction(db, () => {
    getProjectById(db, id);
    db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    removeSearchEntry(db, 'project', id);
    return { deleted: true, id };
  });
}
