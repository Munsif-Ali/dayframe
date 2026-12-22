export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskView = 'today' | 'inbox' | 'upcoming' | 'all';
export type TaskSort = 'sort_order' | 'priority' | 'due_date' | 'created_at';
export type FocusMode = 'focus' | 'short_break' | 'long_break';
export type FocusStatus = 'running' | 'paused' | 'completed' | 'cancelled';
export type ThemeMode = 'system' | 'light' | 'dark';
export type AnalyticsRange = '7d' | '30d' | 'all';

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  archived: number | boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectWithCounts extends Project {
  active_task_count: number;
  note_count: number;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface Subtask {
  id: string;
  task_id: string;
  title: string;
  completed: number | boolean;
  sort_order: number;
  created_at: string;
}

export interface TaskDetail {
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
  tags: Tag[];
  subtasks: Subtask[];
  project?: { id: string; name: string; color: string } | null;
  note_count: number;
}

export interface NoteSummary {
  id: string;
  project_id: string | null;
  title: string;
  slug: string;
  excerpt: string;
  pinned: number | boolean;
  archived: number | boolean;
  tags: Tag[];
  backlink_count: number;
  linked_task_count: number;
  created_at: string;
  updated_at: string;
  project?: { id: string; name: string; color: string } | null;
}

export interface TaskFullDetail extends TaskDetail {
  linked_notes: NoteSummary[];
}

export interface NoteOutgoingLink {
  raw_title: string;
  target_note_id: string | null;
  target_title?: string | null;
}

export interface NoteBacklink {
  source_note_id: string;
  source_title: string;
  updated_at: string;
}

export interface NoteLinkedTask {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
}

export interface NoteDetail extends NoteSummary {
  content: string;
  outgoing_links: NoteOutgoingLink[];
  backlinks: NoteBacklink[];
  linked_tasks: NoteLinkedTask[];
}

export interface FocusSessionView {
  id: string;
  task_id: string | null;
  project_id: string | null;
  task_title: string | null;
  project_name: string | null;
  mode: FocusMode;
  planned_minutes: number;
  actual_seconds: number;
  elapsed_seconds: number;
  remaining_seconds: number;
  status: FocusStatus;
  started_at: string;
  last_resumed_at: string | null;
  paused_at: string | null;
  ended_at: string | null;
  notes: string;
}

export interface SearchResult {
  entity_type: 'task' | 'note' | 'project';
  entity_id: string;
  title: string;
  snippet: string;
  tags: string[];
  project_id: string | null;
  updated_at: string;
}

export interface AnalyticsResponse {
  range: AnalyticsRange;
  kpis: {
    total_focus_minutes: number;
    completed_tasks: number;
    avg_daily_focus_minutes: number;
    current_streak_days: number;
  };
  daily_series: Array<{
    date: string;
    focus_minutes: number;
    completed_tasks: number;
  }>;
  project_breakdown: Array<{
    project_id: string | null;
    project_name: string;
    color: string;
    focus_minutes: number;
  }>;
  estimate_vs_actual: Array<{
    task_id: string;
    title: string;
    estimated_minutes: number;
    actual_focus_minutes: number;
  }>;
}

export interface Settings {
  theme: ThemeMode;
  default_focus_minutes: number;
  default_short_break_minutes: number;
  default_long_break_minutes: number;
  sound_enabled: boolean;
  week_starts_on: 'monday' | 'sunday';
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
