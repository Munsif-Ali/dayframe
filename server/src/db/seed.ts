import type { DatabaseSync } from 'node:sqlite';
import { logManualFocusSession } from '../services/focus.service.js';
import { createNote } from '../services/notes.service.js';
import { createProject } from '../services/projects.service.js';
import { createSubtask, createTask, updateSubtask } from '../services/tasks.service.js';
import { getLocalTodayDate } from '../utils/date.js';

function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, (d ?? 1) + days);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function seedDemoDataIfEmpty(db: DatabaseSync): boolean {
  const counts = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM projects) AS projects,
         (SELECT COUNT(*) FROM tasks) AS tasks,
         (SELECT COUNT(*) FROM notes) AS notes`
    )
    .get() as { projects: number; tasks: number; notes: number };

  if (counts.projects > 0 || counts.tasks > 0 || counts.notes > 0) {
    return false;
  }

  const today = getLocalTodayDate();
  const tomorrow = addDays(today, 1);
  const inThreeDays = addDays(today, 3);
  const yesterdayIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  // 1. Projects
  const pProduct = createProject(db, {
    name: 'Product Launch',
    description: 'Q1 release milestones, onboarding polish, and launch checklist.',
    color: '#4F46E5'
  });
  const pEngineering = createProject(db, {
    name: 'Engineering',
    description: 'Architecture, performance tuning, and automated testing.',
    color: '#0D9488'
  });
  const pPersonal = createProject(db, {
    name: 'Personal Growth',
    description: 'Reading notes, weekly reviews, and deep-work habits.',
    color: '#D97706'
  });

  // 2. Tasks (Today, In Progress, Upcoming, Inbox, Done)
  const t1 = createTask(db, {
    title: 'Finalize release notes & changelog',
    description: 'Summarize key features, keyboard shortcuts, and migration steps for v1.0.',
    status: 'in_progress',
    priority: 'urgent',
    due_date: today,
    scheduled_date: today,
    estimated_minutes: 50,
    project_id: pProduct.id,
    tags: ['launch', 'docs']
  });
  const st1 = createSubtask(db, t1.id, 'Draft highlights for Focus Timer & Wiki-Links');
  updateSubtask(db, t1.id, st1.id, { completed: true });
  createSubtask(db, t1.id, 'Review screenshots and export instructions');

  const t2 = createTask(db, {
    title: 'Run 25m deep-work block on API caching',
    description: 'Profile SQLite query latency on analytics endpoints and verify WAL mode.',
    status: 'todo',
    priority: 'high',
    due_date: today,
    scheduled_date: today,
    estimated_minutes: 25,
    project_id: pEngineering.id,
    tags: ['performance', 'sqlite']
  });
  createSubtask(db, t2.id, 'Benchmark 30-day analytics summary');
  createSubtask(db, t2.id, 'Check FTS5 query latency');

  createTask(db, {
    title: 'Triage user feedback from beta testers',
    description: 'Categorize UX suggestions into quick wins vs. next-sprint backlog.',
    status: 'todo',
    priority: 'medium',
    due_date: null,
    scheduled_date: null,
    estimated_minutes: 30,
    project_id: null, // Inbox item
    tags: ['inbox', 'triage']
  });

  createTask(db, {
    title: 'Prepare demo walkthrough script',
    description: 'Show Quick Capture, Focus Timer, Wiki-Linked Notes, and Cmd+K search.',
    status: 'todo',
    priority: 'high',
    due_date: tomorrow,
    scheduled_date: tomorrow,
    estimated_minutes: 40,
    project_id: pProduct.id,
    tags: ['demo']
  });

  createTask(db, {
    title: 'Weekly review & reflection',
    description: 'Review completed tasks, focus streaks, and plan next week priorities.',
    status: 'todo',
    priority: 'low',
    due_date: inThreeDays,
    scheduled_date: inThreeDays,
    estimated_minutes: 20,
    project_id: pPersonal.id,
    tags: ['review']
  });

  const tDone = createTask(db, {
    title: 'Set up automated Vitest CI suite',
    description: 'Unit, integration, and React component tests passing.',
    status: 'done',
    priority: 'high',
    due_date: today,
    scheduled_date: today,
    estimated_minutes: 45,
    project_id: pEngineering.id,
    tags: ['testing', 'ci']
  });

  // 3. Completed Focus Sessions (populates Analytics & Task actual_focus_minutes)
  logManualFocusSession(db, {
    task_id: tDone.id,
    project_id: pEngineering.id,
    minutes: 45,
    ended_at: yesterdayIso,
    notes: 'Completed backend + frontend Vitest setup.'
  });
  logManualFocusSession(db, {
    task_id: t1.id,
    project_id: pProduct.id,
    minutes: 25,
    notes: 'Outlined launch changelog sections.'
  });

  // 4. Linked Markdown Notes with [[wiki-links]]
  createNote(db, {
    title: 'Launch Checklist',
    content: `# Product Launch Checklist\n\nKey docs to verify before shipping:\n- [[Dayframe Architecture]]\n- [[Focus Workflow]]\n\n## Reminders\n- Verify JSON & Markdown ZIP exports.\n- Test \`Cmd/Ctrl+K\` command palette.`,
    project_id: pProduct.id,
    tags: ['launch', 'checklist'],
    pinned: true,
    task_id: t1.id
  });

  createNote(db, {
    title: 'Dayframe Architecture',
    content: `# Dayframe Architecture\n\nLocal-first stack:\n- **Backend:** Fastify + Node 22 \`node:sqlite\` (WAL + FTS5)\n- **Frontend:** React + Vite + Tailwind CSS\n\nSee also [[Launch Checklist]] and [[Focus Workflow]].`,
    project_id: pEngineering.id,
    tags: ['architecture', 'sqlite'],
    pinned: false,
    task_id: t2.id
  });

  createNote(db, {
    title: 'Focus Workflow',
    content: `# Daily Deep-Work Workflow\n\n1. Capture tasks into **Inbox** using Quick Capture.\n2. Schedule top 3 priorities for **Today**.\n3. Start a 25m focus block linked to a task.\n4. Summarize learnings in linked notes like [[Dayframe Architecture]].`,
    project_id: pPersonal.id,
    tags: ['habits', 'focus'],
    pinned: false
  });

  return true;
}
