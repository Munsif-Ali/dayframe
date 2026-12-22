import type {
  AnalyticsRange,
  AnalyticsResponse,
  FocusMode,
  FocusSessionView,
  NoteDetail,
  NoteSummary,
  Project,
  ProjectWithCounts,
  SearchResult,
  Settings,
  Subtask,
  Tag,
  TaskDetail,
  TaskFullDetail,
  TaskPriority,
  TaskStatus,
} from '../types/api';
import { ApiError } from './client';

const STORAGE_KEY = 'dayframe_demo_db_v1';

interface DemoDb {
  projects: Project[];
  tasks: Array<{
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
    tagNames: string[];
  }>;
  subtasks: Subtask[];
  notes: Array<{
    id: string;
    project_id: string | null;
    title: string;
    slug: string;
    content: string;
    pinned: boolean;
    archived: boolean;
    created_at: string;
    updated_at: string;
    tagNames: string[];
  }>;
  taskNotes: Array<{ task_id: string; note_id: string }>;
  focusSessions: Array<{
    id: string;
    task_id: string | null;
    project_id: string | null;
    mode: FocusMode;
    planned_minutes: number;
    actual_seconds: number;
    status: 'running' | 'paused' | 'completed' | 'cancelled';
    started_at: string;
    last_resumed_at: string | null;
    paused_at: string | null;
    ended_at: string | null;
    notes: string;
  }>;
  settings: Settings;
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function localYmd(d = new Date()): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function addDaysYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return localYmd(new Date(y, (m ?? 1) - 1, (d ?? 1) + delta));
}

function toSlug(s: string): string {
  return (
    s
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'untitled'
  );
}

function extractWikiLinks(content: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const re = /\[\[([^\]]+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    const raw = m[1].split('|')[0].trim();
    if (raw && !seen.has(raw.toLowerCase())) {
      seen.add(raw.toLowerCase());
      out.push(raw);
    }
  }
  return out;
}

function makeTagObjects(names: string[]): Tag[] {
  return names.map((name) => ({
    id: `tag-${name.toLowerCase()}`,
    name,
    color: '#6366F1',
    created_at: new Date().toISOString(),
  }));
}

function createInitialDb(): DemoDb {
  const now = new Date().toISOString();
  const today = localYmd();
  const tomorrow = addDaysYmd(today, 1);
  const inThreeDays = addDaysYmd(today, 3);
  const yesterdayIso = new Date(Date.now() - 86_400_000).toISOString();

  const p1: Project = {
    id: uuid(),
    name: 'Product Launch',
    description: 'Q1 release milestones, onboarding polish, and launch checklist.',
    color: '#4F46E5',
    archived: false,
    sort_order: 0,
    created_at: now,
    updated_at: now,
  };
  const p2: Project = {
    id: uuid(),
    name: 'Engineering',
    description: 'Architecture, performance tuning, and automated testing.',
    color: '#0D9488',
    archived: false,
    sort_order: 1,
    created_at: now,
    updated_at: now,
  };
  const p3: Project = {
    id: uuid(),
    name: 'Personal Growth',
    description: 'Reading notes, weekly reviews, and deep-work habits.',
    color: '#D97706',
    archived: false,
    sort_order: 2,
    created_at: now,
    updated_at: now,
  };

  const t1Id = uuid();
  const t2Id = uuid();
  const t3Id = uuid();
  const t4Id = uuid();
  const t5Id = uuid();
  const tDoneId = uuid();

  const n1Id = uuid();
  const n2Id = uuid();
  const n3Id = uuid();

  return {
    projects: [p1, p2, p3],
    tasks: [
      {
        id: t1Id,
        project_id: p1.id,
        title: 'Finalize release notes & changelog',
        description: 'Summarize key features, keyboard shortcuts, and migration steps for v1.0.',
        status: 'in_progress',
        priority: 'urgent',
        due_date: today,
        scheduled_date: today,
        estimated_minutes: 50,
        actual_focus_minutes: 25,
        sort_order: 0,
        completed_at: null,
        created_at: now,
        updated_at: now,
        tagNames: ['launch', 'docs'],
      },
      {
        id: t2Id,
        project_id: p2.id,
        title: 'Run 25m deep-work block on API caching',
        description: 'Profile query latency on analytics endpoints and verify WAL mode.',
        status: 'todo',
        priority: 'high',
        due_date: today,
        scheduled_date: today,
        estimated_minutes: 25,
        actual_focus_minutes: 0,
        sort_order: 1,
        completed_at: null,
        created_at: now,
        updated_at: now,
        tagNames: ['performance', 'sqlite'],
      },
      {
        id: t3Id,
        project_id: null,
        title: 'Triage user feedback from beta testers',
        description: 'Categorize UX suggestions into quick wins vs. next-sprint backlog.',
        status: 'todo',
        priority: 'medium',
        due_date: null,
        scheduled_date: null,
        estimated_minutes: 30,
        actual_focus_minutes: 0,
        sort_order: 2,
        completed_at: null,
        created_at: now,
        updated_at: now,
        tagNames: ['inbox', 'triage'],
      },
      {
        id: t4Id,
        project_id: p1.id,
        title: 'Prepare demo walkthrough script',
        description: 'Show Quick Capture, Focus Timer, Wiki-Linked Notes, and Cmd+K search.',
        status: 'todo',
        priority: 'high',
        due_date: tomorrow,
        scheduled_date: tomorrow,
        estimated_minutes: 40,
        actual_focus_minutes: 0,
        sort_order: 3,
        completed_at: null,
        created_at: now,
        updated_at: now,
        tagNames: ['demo'],
      },
      {
        id: t5Id,
        project_id: p3.id,
        title: 'Weekly review & reflection',
        description: 'Review completed tasks, focus streaks, and plan next week priorities.',
        status: 'todo',
        priority: 'low',
        due_date: inThreeDays,
        scheduled_date: inThreeDays,
        estimated_minutes: 20,
        actual_focus_minutes: 0,
        sort_order: 4,
        completed_at: null,
        created_at: now,
        updated_at: now,
        tagNames: ['review'],
      },
      {
        id: tDoneId,
        project_id: p2.id,
        title: 'Set up automated Vitest CI suite',
        description: 'Unit, integration, and React component tests passing.',
        status: 'done',
        priority: 'high',
        due_date: today,
        scheduled_date: today,
        estimated_minutes: 45,
        actual_focus_minutes: 45,
        sort_order: 5,
        completed_at: now,
        created_at: now,
        updated_at: now,
        tagNames: ['testing', 'ci'],
      },
    ],
    subtasks: [
      { id: uuid(), task_id: t1Id, title: 'Draft highlights for Focus Timer & Wiki-Links', completed: true, sort_order: 0, created_at: now },
      { id: uuid(), task_id: t1Id, title: 'Review screenshots and export instructions', completed: false, sort_order: 1, created_at: now },
      { id: uuid(), task_id: t2Id, title: 'Benchmark 30-day analytics summary', completed: false, sort_order: 0, created_at: now },
      { id: uuid(), task_id: t2Id, title: 'Check FTS5 query latency', completed: false, sort_order: 1, created_at: now },
    ],
    notes: [
      {
        id: n1Id,
        project_id: p1.id,
        title: 'Launch Checklist',
        slug: 'launch-checklist',
        content: '# Product Launch Checklist\n\nKey docs to verify before shipping:\n- [[Dayframe Architecture]]\n- [[Focus Workflow]]\n\n## Reminders\n- Verify JSON & Markdown exports.\n- Test `Cmd/Ctrl+K` command palette.',
        pinned: true,
        archived: false,
        created_at: now,
        updated_at: now,
        tagNames: ['launch', 'checklist'],
      },
      {
        id: n2Id,
        project_id: p2.id,
        title: 'Dayframe Architecture',
        slug: 'dayframe-architecture',
        content: '# Dayframe Architecture\n\nLocal-first stack:\n- **Backend:** Fastify + Node 22 `node:sqlite` (WAL + FTS5)\n- **Frontend:** React + Vite + Tailwind CSS\n\nSee also [[Launch Checklist]] and [[Focus Workflow]].',
        pinned: false,
        archived: false,
        created_at: now,
        updated_at: now,
        tagNames: ['architecture', 'sqlite'],
      },
      {
        id: n3Id,
        project_id: p3.id,
        title: 'Focus Workflow',
        slug: 'focus-workflow',
        content: '# Daily Deep-Work Workflow\n\n1. Capture tasks into **Inbox** using Quick Capture.\n2. Schedule top 3 priorities for **Today**.\n3. Start a 25m focus block linked to a task.\n4. Summarize learnings in linked notes like [[Dayframe Architecture]].',
        pinned: false,
        archived: false,
        created_at: now,
        updated_at: now,
        tagNames: ['habits', 'focus'],
      },
    ],
    taskNotes: [
      { task_id: t1Id, note_id: n1Id },
      { task_id: t2Id, note_id: n2Id },
    ],
    focusSessions: [
      {
        id: uuid(),
        task_id: tDoneId,
        project_id: p2.id,
        mode: 'focus',
        planned_minutes: 45,
        actual_seconds: 2700,
        status: 'completed',
        started_at: yesterdayIso,
        last_resumed_at: null,
        paused_at: null,
        ended_at: yesterdayIso,
        notes: 'Completed backend + frontend Vitest setup.',
      },
      {
        id: uuid(),
        task_id: t1Id,
        project_id: p1.id,
        mode: 'focus',
        planned_minutes: 25,
        actual_seconds: 1500,
        status: 'completed',
        started_at: now,
        last_resumed_at: null,
        paused_at: null,
        ended_at: now,
        notes: 'Outlined launch changelog sections.',
      },
    ],
    settings: {
      theme: 'system',
      default_focus_minutes: 25,
      default_short_break_minutes: 5,
      default_long_break_minutes: 15,
      sound_enabled: true,
      week_starts_on: 'monday',
    },
  };
}

function loadDb(): DemoDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DemoDb;
  } catch {
    // Fallback to initial seed
  }
  const seeded = createInitialDb();
  saveDb(seeded);
  return seeded;
}

function saveDb(db: DemoDb): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function hydrateTask(db: DemoDb, t: DemoDb['tasks'][number]): TaskDetail {
  const proj = t.project_id ? db.projects.find((p) => p.id === t.project_id) : null;
  return {
    id: t.id,
    project_id: t.project_id,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    due_date: t.due_date,
    scheduled_date: t.scheduled_date,
    estimated_minutes: t.estimated_minutes,
    actual_focus_minutes: t.actual_focus_minutes,
    sort_order: t.sort_order,
    completed_at: t.completed_at,
    created_at: t.created_at,
    updated_at: t.updated_at,
    tags: makeTagObjects(t.tagNames),
    subtasks: db.subtasks.filter((s) => s.task_id === t.id).sort((a, b) => a.sort_order - b.sort_order),
    project: proj ? { id: proj.id, name: proj.name, color: proj.color } : null,
    note_count: db.taskNotes.filter((tn) => tn.task_id === t.id).length,
  };
}

function hydrateNoteSummary(db: DemoDb, n: DemoDb['notes'][number]): NoteSummary {
  const proj = n.project_id ? db.projects.find((p) => p.id === n.project_id) : null;
  const backlinkCount = db.notes.filter(
    (other) => !other.archived && other.id !== n.id && extractWikiLinks(other.content).some((w) => w.toLowerCase() === n.title.toLowerCase()),
  ).length;
  return {
    id: n.id,
    project_id: n.project_id,
    title: n.title,
    slug: n.slug,
    excerpt: n.content.replace(/\s+/g, ' ').trim().slice(0, 160),
    pinned: n.pinned,
    archived: n.archived,
    tags: makeTagObjects(n.tagNames),
    backlink_count: backlinkCount,
    linked_task_count: db.taskNotes.filter((tn) => tn.note_id === n.id).length,
    created_at: n.created_at,
    updated_at: n.updated_at,
    project: proj ? { id: proj.id, name: proj.name, color: proj.color } : null,
  };
}

function hydrateNoteDetail(db: DemoDb, n: DemoDb['notes'][number]): NoteDetail {
  const summary = hydrateNoteSummary(db, n);
  const outgoing_links = extractWikiLinks(n.content).map((raw) => {
    const target = db.notes.find((other) => other.title.toLowerCase() === raw.toLowerCase());
    return {
      raw_title: raw,
      target_note_id: target ? target.id : null,
      target_title: target ? target.title : null,
    };
  });
  const backlinks = db.notes
    .filter((other) => !other.archived && other.id !== n.id && extractWikiLinks(other.content).some((w) => w.toLowerCase() === n.title.toLowerCase()))
    .map((other) => ({
      source_note_id: other.id,
      source_title: other.title,
      updated_at: other.updated_at,
    }));
  const linked_tasks = db.taskNotes
    .filter((tn) => tn.note_id === n.id)
    .map((tn) => db.tasks.find((t) => t.id === tn.task_id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .map((t) => ({ id: t.id, title: t.title, status: t.status, priority: t.priority }));

  return { ...summary, content: n.content, outgoing_links, backlinks, linked_tasks };
}

function toFocusView(db: DemoDb, s: DemoDb['focusSessions'][number]): FocusSessionView {
  const nowMs = Date.now();
  let elapsed = s.actual_seconds;
  if (s.status === 'running' && s.last_resumed_at) {
    elapsed += Math.max(0, Math.floor((nowMs - Date.parse(s.last_resumed_at)) / 1000));
  }
  const remaining = Math.max(0, s.planned_minutes * 60 - elapsed);
  const task = s.task_id ? db.tasks.find((t) => t.id === s.task_id) : null;
  const proj = s.project_id ? db.projects.find((p) => p.id === s.project_id) : null;
  return {
    ...s,
    elapsed_seconds: elapsed,
    remaining_seconds: remaining,
    task_title: task?.title ?? null,
    project_name: proj?.name ?? null,
  };
}

export async function handleDemoRequest<T>(
  rawPath: string,
  options: RequestInit = {},
): Promise<T> {
  const url = new URL(rawPath, 'http://demo.local');
  const pathname = url.pathname;
  const method = (options.method ?? 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const db = loadDb();
  const now = new Date().toISOString();

  // Projects
  if (pathname === '/api/v1/projects' && method === 'GET') {
    const includeArchived = url.searchParams.get('includeArchived') === 'true';
    const projects: ProjectWithCounts[] = db.projects
      .filter((p) => includeArchived || !p.archived)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((p) => ({
        ...p,
        active_task_count: db.tasks.filter((t) => t.project_id === p.id && t.status !== 'done').length,
        note_count: db.notes.filter((n) => n.project_id === p.id && !n.archived).length,
      }));
    return { projects } as T;
  }
  if (pathname === '/api/v1/projects' && method === 'POST') {
    const project: Project = {
      id: uuid(),
      name: body.name,
      description: body.description ?? '',
      color: body.color ?? '#4F46E5',
      archived: false,
      sort_order: db.projects.length,
      created_at: now,
      updated_at: now,
    };
    db.projects.push(project);
    saveDb(db);
    return { project } as T;
  }
  const projMatch = /^\/api\/v1\/projects\/([^/]+)$/.exec(pathname);
  if (projMatch) {
    const pid = projMatch[1];
    const proj = db.projects.find((p) => p.id === pid);
    if (!proj) throw new ApiError(404, 'NOT_FOUND', 'Project not found');
    if (method === 'PATCH') {
      Object.assign(proj, body, { updated_at: now });
      saveDb(db);
      return { project: proj } as T;
    }
    if (method === 'DELETE') {
      db.projects = db.projects.filter((p) => p.id !== pid);
      db.tasks.forEach((t) => {
        if (t.project_id === pid) t.project_id = null;
      });
      saveDb(db);
      return { deleted: true } as T;
    }
  }

  // Tasks
  if (pathname === '/api/v1/tasks' && method === 'GET') {
    const view = url.searchParams.get('view') ?? 'all';
    const today = url.searchParams.get('today') ?? localYmd();
    const projectId = url.searchParams.get('projectId');
    const status = url.searchParams.get('status');
    const priority = url.searchParams.get('priority');
    const tag = url.searchParams.get('tag');
    const upcomingEnd = addDaysYmd(today, 7);

    let list = db.tasks.slice();
    if (view === 'today') {
      list = list.filter((t) => t.status !== 'done' && (t.due_date === today || t.scheduled_date === today || (t.due_date && t.due_date < today)));
    } else if (view === 'inbox') {
      list = list.filter((t) => !t.project_id && t.status !== 'done');
    } else if (view === 'upcoming') {
      list = list.filter((t) => t.status !== 'done' && t.due_date && t.due_date > today && t.due_date <= upcomingEnd);
    }
    if (projectId) list = list.filter((t) => t.project_id === projectId);
    if (status) list = list.filter((t) => t.status === status);
    if (priority) list = list.filter((t) => t.priority === priority);
    if (tag) list = list.filter((t) => t.tagNames.includes(tag.toLowerCase()));

    list.sort((a, b) => a.sort_order - b.sort_order);
    return { tasks: list.map((t) => hydrateTask(db, t)) } as T;
  }
  if (pathname === '/api/v1/tasks' && method === 'POST') {
    const task = {
      id: uuid(),
      project_id: body.project_id ?? null,
      title: body.title,
      description: body.description ?? '',
      status: (body.status ?? 'todo') as TaskStatus,
      priority: (body.priority ?? 'medium') as TaskPriority,
      due_date: body.due_date ?? null,
      scheduled_date: body.scheduled_date ?? null,
      estimated_minutes: body.estimated_minutes ?? null,
      actual_focus_minutes: 0,
      sort_order: db.tasks.length,
      completed_at: body.status === 'done' ? now : null,
      created_at: now,
      updated_at: now,
      tagNames: (body.tags ?? []) as string[],
    };
    db.tasks.push(task);
    saveDb(db);
    return { task: hydrateTask(db, task) } as T;
  }
  if (pathname === '/api/v1/tasks/reorder' && method === 'POST') {
    for (const item of body.items ?? []) {
      const t = db.tasks.find((x) => x.id === item.id);
      if (t) {
        t.sort_order = item.sort_order;
        if (item.status) {
          t.status = item.status;
          t.completed_at = item.status === 'done' ? t.completed_at ?? now : null;
        }
      }
    }
    saveDb(db);
    return { updated: (body.items ?? []).length } as T;
  }

  const taskSubMatch = /^\/api\/v1\/tasks\/([^/]+)\/subtasks$/.exec(pathname);
  if (taskSubMatch && method === 'POST') {
    const sub: Subtask = {
      id: uuid(),
      task_id: taskSubMatch[1],
      title: body.title,
      completed: false,
      sort_order: db.subtasks.filter((s) => s.task_id === taskSubMatch[1]).length,
      created_at: now,
    };
    db.subtasks.push(sub);
    saveDb(db);
    return { subtask: sub } as T;
  }
  const subItemMatch = /^\/api\/v1\/tasks\/([^/]+)\/subtasks\/([^/]+)$/.exec(pathname);
  if (subItemMatch) {
    const [, tid, sid] = subItemMatch;
    if (method === 'PATCH') {
      const sub = db.subtasks.find((s) => s.id === sid && s.task_id === tid);
      if (!sub) throw new ApiError(404, 'NOT_FOUND', 'Subtask not found');
      Object.assign(sub, body);
      saveDb(db);
      return { subtask: sub } as T;
    }
    if (method === 'DELETE') {
      db.subtasks = db.subtasks.filter((s) => !(s.id === sid && s.task_id === tid));
      saveDb(db);
      return { deleted: true } as T;
    }
  }
  const taskNoteLinkMatch = /^\/api\/v1\/tasks\/([^/]+)\/notes\/([^/]+)$/.exec(pathname);
  if (taskNoteLinkMatch) {
    const [, tid, nid] = taskNoteLinkMatch;
    if (method === 'POST') {
      if (!db.taskNotes.some((tn) => tn.task_id === tid && tn.note_id === nid)) {
        db.taskNotes.push({ task_id: tid, note_id: nid });
        saveDb(db);
      }
      return { linked: true } as T;
    }
    if (method === 'DELETE') {
      db.taskNotes = db.taskNotes.filter((tn) => !(tn.task_id === tid && tn.note_id === nid));
      saveDb(db);
      return { linked: false } as T;
    }
  }
  const taskMatch = /^\/api\/v1\/tasks\/([^/]+)$/.exec(pathname);
  if (taskMatch) {
    const tid = taskMatch[1];
    const task = db.tasks.find((t) => t.id === tid);
    if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task not found');
    if (method === 'GET') {
      const detail = hydrateTask(db, task);
      const linked_notes = db.taskNotes
        .filter((tn) => tn.task_id === tid)
        .map((tn) => db.notes.find((n) => n.id === tn.note_id))
        .filter((n): n is NonNullable<typeof n> => Boolean(n))
        .map((n) => hydrateNoteSummary(db, n));
      return { task: { ...detail, linked_notes } as TaskFullDetail } as T;
    }
    if (method === 'PATCH') {
      const { tags, ...rest } = body;
      Object.assign(task, rest, { updated_at: now });
      if (tags !== undefined) task.tagNames = tags;
      if (rest.status === 'done' && !task.completed_at) task.completed_at = now;
      if (rest.status && rest.status !== 'done') task.completed_at = null;
      saveDb(db);
      return { task: hydrateTask(db, task) } as T;
    }
    if (method === 'DELETE') {
      db.tasks = db.tasks.filter((t) => t.id !== tid);
      db.subtasks = db.subtasks.filter((s) => s.task_id !== tid);
      saveDb(db);
      return { deleted: true } as T;
    }
  }

  // Focus Timer
  if (pathname === '/api/v1/focus/active' && method === 'GET') {
    const active = db.focusSessions.find((s) => s.status === 'running' || s.status === 'paused');
    return { session: active ? toFocusView(db, active) : null } as T;
  }
  if (pathname === '/api/v1/focus/sessions' && method === 'GET') {
    const sessions = db.focusSessions.slice().reverse().slice(0, 50).map((s) => toFocusView(db, s));
    return { sessions } as T;
  }
  if (pathname === '/api/v1/focus/start' && method === 'POST') {
    const existing = db.focusSessions.find((s) => s.status === 'running' || s.status === 'paused');
    if (existing) {
      throw new ApiError(409, 'ACTIVE_SESSION_EXISTS', 'An active focus session is already running or paused', {
        active_session: toFocusView(db, existing),
      });
    }
    const sess = {
      id: uuid(),
      task_id: body.task_id ?? null,
      project_id: body.project_id ?? null,
      mode: (body.mode ?? 'focus') as FocusMode,
      planned_minutes: body.planned_minutes ?? 25,
      actual_seconds: 0,
      status: 'running' as const,
      started_at: now,
      last_resumed_at: now,
      paused_at: null,
      ended_at: null,
      notes: body.notes ?? '',
    };
    db.focusSessions.push(sess);
    saveDb(db);
    return { session: toFocusView(db, sess) } as T;
  }
  if (pathname === '/api/v1/focus/manual' && method === 'POST') {
    const minutes = Number(body.minutes ?? 25);
    const sess = {
      id: uuid(),
      task_id: body.task_id ?? null,
      project_id: body.project_id ?? null,
      mode: 'focus' as const,
      planned_minutes: minutes,
      actual_seconds: minutes * 60,
      status: 'completed' as const,
      started_at: now,
      last_resumed_at: null,
      paused_at: null,
      ended_at: body.ended_at ?? now,
      notes: body.notes ?? '',
    };
    db.focusSessions.push(sess);
    if (sess.task_id) {
      const t = db.tasks.find((x) => x.id === sess.task_id);
      if (t) t.actual_focus_minutes += minutes;
    }
    saveDb(db);
    return { session: toFocusView(db, sess), task_actual_focus_minutes: null } as T;
  }
  const focusActionMatch = /^\/api\/v1\/focus\/([^/]+)\/(pause|resume|complete|cancel)$/.exec(pathname);
  if (focusActionMatch && method === 'POST') {
    const [, sid, action] = focusActionMatch;
    const sess = db.focusSessions.find((s) => s.id === sid);
    if (!sess) throw new ApiError(404, 'NOT_FOUND', 'Focus session not found');
    const view = toFocusView(db, sess);
    if (action === 'pause') {
      sess.actual_seconds = view.elapsed_seconds;
      sess.status = 'paused';
      sess.paused_at = now;
      sess.last_resumed_at = null;
    } else if (action === 'resume') {
      sess.status = 'running';
      sess.last_resumed_at = now;
      sess.paused_at = null;
    } else if (action === 'complete') {
      sess.actual_seconds = view.elapsed_seconds;
      sess.status = 'completed';
      sess.ended_at = now;
      sess.last_resumed_at = null;
      const mins = Math.max(1, Math.round(sess.actual_seconds / 60));
      if (sess.mode === 'focus' && sess.task_id) {
        const t = db.tasks.find((x) => x.id === sess.task_id);
        if (t) t.actual_focus_minutes += mins;
      }
    } else if (action === 'cancel') {
      sess.actual_seconds = view.elapsed_seconds;
      sess.status = 'cancelled';
      sess.ended_at = now;
      sess.last_resumed_at = null;
    }
    saveDb(db);
    return { session: toFocusView(db, sess) } as T;
  }

  // Notes
  if (pathname === '/api/v1/notes' && method === 'GET') {
    const includeArchived = url.searchParams.get('includeArchived') === 'true';
    const projectId = url.searchParams.get('projectId');
    const notes = db.notes
      .filter((n) => (includeArchived || !n.archived) && (!projectId || n.project_id === projectId))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at))
      .map((n) => hydrateNoteSummary(db, n));
    return { notes } as T;
  }
  if (pathname === '/api/v1/notes' && method === 'POST') {
    const note = {
      id: uuid(),
      project_id: body.project_id ?? null,
      title: body.title,
      slug: toSlug(body.title),
      content: body.content ?? '',
      pinned: Boolean(body.pinned),
      archived: false,
      created_at: now,
      updated_at: now,
      tagNames: (body.tags ?? []) as string[],
    };
    db.notes.push(note);
    if (body.task_id) db.taskNotes.push({ task_id: body.task_id, note_id: note.id });
    saveDb(db);
    return { note: hydrateNoteDetail(db, note) } as T;
  }
  const noteMatch = /^\/api\/v1\/notes\/([^/]+)$/.exec(pathname);
  if (noteMatch) {
    const nid = noteMatch[1];
    const note = db.notes.find((n) => n.id === nid);
    if (!note) throw new ApiError(404, 'NOT_FOUND', 'Note not found');
    if (method === 'GET') return { note: hydrateNoteDetail(db, note) } as T;
    if (method === 'PATCH') {
      const { tags, ...rest } = body;
      Object.assign(note, rest, { updated_at: now });
      if (rest.title) note.slug = toSlug(rest.title);
      if (tags !== undefined) note.tagNames = tags;
      saveDb(db);
      return { note: hydrateNoteDetail(db, note) } as T;
    }
    if (method === 'DELETE') {
      db.notes = db.notes.filter((n) => n.id !== nid);
      db.taskNotes = db.taskNotes.filter((tn) => tn.note_id !== nid);
      saveDb(db);
      return { deleted: true } as T;
    }
  }

  // Search
  if (pathname === '/api/v1/search' && method === 'GET') {
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const type = url.searchParams.get('type') ?? 'all';
    const tag = (url.searchParams.get('tag') ?? '').trim().toLowerCase();
    const results: SearchResult[] = [];

    if (type === 'all' || type === 'task') {
      for (const t of db.tasks) {
        if (tag && !t.tagNames.includes(tag)) continue;
        if (!q || t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)) {
          results.push({
            entity_type: 'task',
            entity_id: t.id,
            title: t.title,
            snippet: t.description.slice(0, 120),
            tags: t.tagNames,
            project_id: t.project_id,
            updated_at: t.updated_at,
          });
        }
      }
    }
    if (type === 'all' || type === 'note') {
      for (const n of db.notes.filter((x) => !x.archived)) {
        if (tag && !n.tagNames.includes(tag)) continue;
        if (!q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)) {
          results.push({
            entity_type: 'note',
            entity_id: n.id,
            title: n.title,
            snippet: n.content.slice(0, 120),
            tags: n.tagNames,
            project_id: n.project_id,
            updated_at: n.updated_at,
          });
        }
      }
    }
    if (type === 'all' || type === 'project') {
      for (const p of db.projects.filter((x) => !x.archived)) {
        if (!q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) {
          results.push({
            entity_type: 'project',
            entity_id: p.id,
            title: p.name,
            snippet: p.description.slice(0, 120),
            tags: [],
            project_id: p.id,
            updated_at: p.updated_at,
          });
        }
      }
    }
    return { results: results.slice(0, 30) } as T;
  }

  // Analytics
  if (pathname === '/api/v1/analytics' && method === 'GET') {
    const range = (url.searchParams.get('range') ?? '7d') as AnalyticsRange;
    const today = url.searchParams.get('today') ?? localYmd();
    const days = range === '30d' ? 30 : 7;
    const daily_series = Array.from({ length: days }, (_, idx) => {
      const date = addDaysYmd(today, -(days - 1 - idx));
      const mins = db.focusSessions
        .filter((s) => s.status === 'completed' && s.ended_at && localYmd(new Date(s.ended_at)) === date)
        .reduce((acc, s) => acc + Math.round(s.actual_seconds / 60), 0);
      const doneCount = db.tasks.filter((t) => t.completed_at && localYmd(new Date(t.completed_at)) === date).length;
      return { date, focus_minutes: mins, completed_tasks: doneCount };
    });
    const totalFocus = daily_series.reduce((a, d) => a + d.focus_minutes, 0);
    const totalDone = daily_series.reduce((a, d) => a + d.completed_tasks, 0);

    const project_breakdown = db.projects.map((p) => ({
      project_id: p.id,
      project_name: p.name,
      color: p.color,
      focus_minutes: db.focusSessions
        .filter((s) => s.status === 'completed' && s.project_id === p.id)
        .reduce((a, s) => a + Math.round(s.actual_seconds / 60), 0),
    }));

    const estimate_vs_actual = db.tasks
      .filter((t) => t.estimated_minutes !== null)
      .slice(0, 8)
      .map((t) => ({
        task_id: t.id,
        title: t.title,
        estimated_minutes: t.estimated_minutes ?? 0,
        actual_focus_minutes: t.actual_focus_minutes,
      }));

    const resp: AnalyticsResponse = {
      range,
      kpis: {
        total_focus_minutes: totalFocus,
        completed_tasks: totalDone,
        avg_daily_focus_minutes: Math.round(totalFocus / days),
        current_streak_days: daily_series.some((d) => d.focus_minutes > 0) ? 2 : 0,
      },
      daily_series,
      project_breakdown,
      estimate_vs_actual,
    };
    return resp as T;
  }

  // Settings
  if (pathname === '/api/v1/settings') {
    if (method === 'GET') return { settings: db.settings } as T;
    if (method === 'PATCH') {
      db.settings = { ...db.settings, ...body };
      saveDb(db);
      return { settings: db.settings } as T;
    }
  }

  // Import JSON
  if (pathname === '/api/v1/import/json' && method === 'POST') {
    const mode = body.mode === 'replace' ? 'replace' : 'merge';
    if (mode === 'replace') {
      localStorage.removeItem(STORAGE_KEY);
    }
    return {
      mode,
      summary: {
        projects: { imported: 0, skipped: 0 },
        tasks: { imported: 0, skipped: 0 },
        notes: { imported: 0, skipped: 0 },
        focus_sessions: { imported: 0, skipped: 0 },
      },
    } as T;
  }

  throw new ApiError(404, 'NOT_FOUND', `Demo route ${method} ${pathname} not found`);
}
