import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { withTransaction } from '../db/connection.js';
import type { FocusMode, FocusSessionView, FocusStatus } from '../types/domain.js';
import { ConflictError, NotFoundError, isSqliteUniqueError } from '../utils/errors.js';
import {
  computeElapsedSeconds,
  computeFocusMinutesIncrement,
  computeRemainingSeconds
} from '../utils/focus-math.js';

interface FocusSessionRow {
  id: string;
  task_id: string | null;
  project_id: string | null;
  mode: FocusMode;
  planned_minutes: number;
  actual_seconds: number;
  status: FocusStatus;
  started_at: string;
  last_resumed_at: string | null;
  paused_at: string | null;
  ended_at: string | null;
  notes: string;
  created_at: string;
  task_title: string | null;
  project_name: string | null;
}

function toSessionView(row: FocusSessionRow, nowMs = Date.now()): FocusSessionView {
  const elapsed_seconds = computeElapsedSeconds(row, nowMs);
  const remaining_seconds = computeRemainingSeconds(row.planned_minutes, elapsed_seconds);

  return {
    id: row.id,
    task_id: row.task_id,
    project_id: row.project_id,
    task_title: row.task_title ?? null,
    project_name: row.project_name ?? null,
    mode: row.mode,
    planned_minutes: row.planned_minutes,
    actual_seconds: row.actual_seconds,
    elapsed_seconds,
    remaining_seconds,
    status: row.status,
    started_at: row.started_at,
    last_resumed_at: row.last_resumed_at,
    paused_at: row.paused_at,
    ended_at: row.ended_at,
    notes: row.notes
  };
}

function fetchSessionRowById(db: DatabaseSync, id: string): FocusSessionRow {
  const row = db
    .prepare(
      `SELECT f.*, t.title AS task_title, p.name AS project_name
       FROM focus_sessions f
       LEFT JOIN tasks t ON t.id = f.task_id
       LEFT JOIN projects p ON p.id = f.project_id
       WHERE f.id = ?`
    )
    .get(id) as FocusSessionRow | undefined;

  if (!row) {
    throw new NotFoundError(`Focus session ${id} not found`);
  }
  return row;
}

export function getActiveFocusSession(db: DatabaseSync): FocusSessionView | null {
  const row = db
    .prepare(
      `SELECT f.*, t.title AS task_title, p.name AS project_name
       FROM focus_sessions f
       LEFT JOIN tasks t ON t.id = f.task_id
       LEFT JOIN projects p ON p.id = f.project_id
       WHERE f.status IN ('running', 'paused')
       LIMIT 1`
    )
    .get() as FocusSessionRow | undefined;

  return row ? toSessionView(row) : null;
}

export function listFocusSessions(
  db: DatabaseSync,
  opts: { limit: number; taskId?: string; projectId?: string }
): FocusSessionView[] {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (opts.taskId) {
    conditions.push('f.task_id = ?');
    params.push(opts.taskId);
  }
  if (opts.projectId) {
    conditions.push('f.project_id = ?');
    params.push(opts.projectId);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(opts.limit);

  const rows = db
    .prepare(
      `SELECT f.*, t.title AS task_title, p.name AS project_name
       FROM focus_sessions f
       LEFT JOIN tasks t ON t.id = f.task_id
       LEFT JOIN projects p ON p.id = f.project_id
       ${whereClause}
       ORDER BY f.started_at DESC
       LIMIT ?`
    )
    .all(...params) as unknown as FocusSessionRow[];

  return rows.map((r) => toSessionView(r));
}

export function startFocusSession(
  db: DatabaseSync,
  input: {
    mode: FocusMode;
    planned_minutes: number;
    task_id?: string | null;
    project_id?: string | null;
    notes: string;
  }
): FocusSessionView {
  try {
    return withTransaction(db, () => {
      const active = getActiveFocusSession(db);
      if (active) {
        throw new ConflictError('An active focus session already exists', {
          activeSession: active
        });
      }

      let resolvedProjectId = input.project_id ?? null;

      if (input.task_id) {
        const task = db
          .prepare('SELECT id, project_id FROM tasks WHERE id = ?')
          .get(input.task_id) as { id: string; project_id: string | null } | undefined;
        if (!task) {
          throw new NotFoundError(`Task ${input.task_id} not found`);
        }
        if (input.project_id === undefined) {
          resolvedProjectId = task.project_id;
        }
      }

      if (resolvedProjectId) {
        const proj = db
          .prepare('SELECT id FROM projects WHERE id = ?')
          .get(resolvedProjectId);
        if (!proj) {
          throw new NotFoundError(`Project ${resolvedProjectId} not found`);
        }
      }

      const id = crypto.randomUUID();
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO focus_sessions (
           id, task_id, project_id, mode, planned_minutes, actual_seconds,
           status, started_at, last_resumed_at, paused_at, ended_at, notes, created_at
         ) VALUES (?, ?, ?, ?, ?, 0, 'running', ?, ?, NULL, NULL, ?, ?)`
      ).run(
        id,
        input.task_id ?? null,
        resolvedProjectId,
        input.mode,
        input.planned_minutes,
        now,
        now,
        input.notes,
        now
      );

      return toSessionView(fetchSessionRowById(db, id));
    });
  } catch (err) {
    if (isSqliteUniqueError(err)) {
      const active = getActiveFocusSession(db);
      throw new ConflictError('An active focus session already exists', {
        activeSession: active
      });
    }
    throw err;
  }
}

export function pauseFocusSession(db: DatabaseSync, id: string): FocusSessionView {
  return withTransaction(db, () => {
    const row = fetchSessionRowById(db, id);
    if (row.status !== 'running') {
      throw new ConflictError(`Cannot pause session in status '${row.status}'`);
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const actualSeconds = computeElapsedSeconds(row, nowMs);

    db.prepare(
      `UPDATE focus_sessions
       SET actual_seconds = ?, status = 'paused', paused_at = ?, last_resumed_at = NULL
       WHERE id = ?`
    ).run(actualSeconds, nowIso, id);

    return toSessionView(fetchSessionRowById(db, id), nowMs);
  });
}

export function resumeFocusSession(db: DatabaseSync, id: string): FocusSessionView {
  return withTransaction(db, () => {
    const row = fetchSessionRowById(db, id);
    if (row.status !== 'paused') {
      throw new ConflictError(`Cannot resume session in status '${row.status}'`);
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    db.prepare(
      `UPDATE focus_sessions
       SET status = 'running', last_resumed_at = ?, paused_at = NULL
       WHERE id = ?`
    ).run(nowIso, id);

    return toSessionView(fetchSessionRowById(db, id), nowMs);
  });
}

export function completeFocusSession(
  db: DatabaseSync,
  id: string,
  notes?: string
): { session: FocusSessionView; task_actual_focus_minutes: number | null } {
  return withTransaction(db, () => {
    const row = fetchSessionRowById(db, id);
    if (row.status !== 'running' && row.status !== 'paused') {
      throw new ConflictError(`Cannot complete session in status '${row.status}'`);
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const finalSeconds = computeElapsedSeconds(row, nowMs);
    const updatedNotes = notes !== undefined ? notes : row.notes;

    db.prepare(
      `UPDATE focus_sessions
       SET actual_seconds = ?, status = 'completed', ended_at = ?,
           last_resumed_at = NULL, paused_at = NULL, notes = ?
       WHERE id = ?`
    ).run(finalSeconds, nowIso, updatedNotes, id);

    let taskActualFocusMinutes: number | null = null;
    if (row.mode === 'focus' && row.task_id) {
      const increment = computeFocusMinutesIncrement(finalSeconds);
      if (increment > 0) {
        db.prepare(
          `UPDATE tasks
           SET actual_focus_minutes = actual_focus_minutes + ?, updated_at = ?
           WHERE id = ?`
        ).run(increment, nowIso, row.task_id);
      }
      const taskRow = db
        .prepare('SELECT actual_focus_minutes FROM tasks WHERE id = ?')
        .get(row.task_id) as { actual_focus_minutes: number } | undefined;
      taskActualFocusMinutes = taskRow ? Number(taskRow.actual_focus_minutes) : null;
    }

    return {
      session: toSessionView(fetchSessionRowById(db, id), nowMs),
      task_actual_focus_minutes: taskActualFocusMinutes
    };
  });
}

export function cancelFocusSession(db: DatabaseSync, id: string): FocusSessionView {
  return withTransaction(db, () => {
    const row = fetchSessionRowById(db, id);
    if (row.status === 'completed' || row.status === 'cancelled') {
      throw new ConflictError(`Cannot cancel session in status '${row.status}'`);
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const finalSeconds = computeElapsedSeconds(row, nowMs);

    db.prepare(
      `UPDATE focus_sessions
       SET actual_seconds = ?, status = 'cancelled', ended_at = ?,
           last_resumed_at = NULL, paused_at = NULL
       WHERE id = ?`
    ).run(finalSeconds, nowIso, id);

    return toSessionView(fetchSessionRowById(db, id), nowMs);
  });
}

export function logManualFocusSession(
  db: DatabaseSync,
  input: {
    task_id?: string | null;
    project_id?: string | null;
    minutes: number;
    ended_at?: string;
    notes: string;
  }
): { session: FocusSessionView; task_actual_focus_minutes: number | null } {
  return withTransaction(db, () => {
    let resolvedProjectId = input.project_id ?? null;

    if (input.task_id) {
      const task = db
        .prepare('SELECT id, project_id FROM tasks WHERE id = ?')
        .get(input.task_id) as { id: string; project_id: string | null } | undefined;
      if (!task) {
        throw new NotFoundError(`Task ${input.task_id} not found`);
      }
      if (input.project_id === undefined) {
        resolvedProjectId = task.project_id;
      }
    }

    if (resolvedProjectId) {
      const proj = db
        .prepare('SELECT id FROM projects WHERE id = ?')
        .get(resolvedProjectId);
      if (!proj) {
        throw new NotFoundError(`Project ${resolvedProjectId} not found`);
      }
    }

    const nowIso = new Date().toISOString();
    const endedAtIso = input.ended_at
      ? new Date(input.ended_at).toISOString()
      : nowIso;
    const startedAtIso = new Date(
      Date.parse(endedAtIso) - input.minutes * 60_000
    ).toISOString();
    const actualSeconds = input.minutes * 60;
    const id = crypto.randomUUID();

    db.prepare(
      `INSERT INTO focus_sessions (
         id, task_id, project_id, mode, planned_minutes, actual_seconds,
         status, started_at, last_resumed_at, paused_at, ended_at, notes, created_at
       ) VALUES (?, ?, ?, 'focus', ?, ?, 'completed', ?, NULL, NULL, ?, ?, ?)`
    ).run(
      id,
      input.task_id ?? null,
      resolvedProjectId,
      input.minutes,
      actualSeconds,
      startedAtIso,
      endedAtIso,
      input.notes,
      nowIso
    );

    let taskActualFocusMinutes: number | null = null;
    if (input.task_id) {
      db.prepare(
        `UPDATE tasks
         SET actual_focus_minutes = actual_focus_minutes + ?, updated_at = ?
         WHERE id = ?`
      ).run(input.minutes, nowIso, input.task_id);

      const taskRow = db
        .prepare('SELECT actual_focus_minutes FROM tasks WHERE id = ?')
        .get(input.task_id) as { actual_focus_minutes: number } | undefined;
      taskActualFocusMinutes = taskRow ? Number(taskRow.actual_focus_minutes) : null;
    }

    return {
      session: toSessionView(fetchSessionRowById(db, id)),
      task_actual_focus_minutes: taskActualFocusMinutes
    };
  });
}
