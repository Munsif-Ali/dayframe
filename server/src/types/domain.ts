export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type FocusMode = 'focus' | 'short_break' | 'long_break';
export type FocusStatus = 'running' | 'paused' | 'completed' | 'cancelled';
export type SearchEntityType = 'task' | 'note' | 'project';
export type ThemePreference = 'system' | 'light' | 'dark';
export type WeekStartsOn = 'monday' | 'sunday';

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  archived: boolean;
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
  completed: boolean;
  sort_order: number;
  created_at: string;
}

export interface Task {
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
}

export interface TaskDetail extends Task {
  tags: Tag[];
  subtasks: Subtask[];
  project: { id: string; name: string; color: string } | null;
  note_count: number;
}

export interface Note {
  id: string;
  project_id: string | null;
  title: string;
  slug: string;
  content: string;
  pinned: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface NoteSummary extends Note {
  tags: Tag[];
  project: { id: string; name: string; color: string } | null;
  backlink_count: number;
  linked_task_count: number;
  excerpt: string;
}

export interface OutgoingNoteLink {
  raw_title: string;
  target_note_id: string | null;
  target_title: string | null;
}

export interface NoteBacklink {
  source_note_id: string;
  source_title: string;
  updated_at: string;
}

export interface LinkedTaskSummary {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
}

export interface NoteDetail extends NoteSummary {
  outgoing_links: OutgoingNoteLink[];
  backlinks: NoteBacklink[];
  linked_tasks: LinkedTaskSummary[];
}

export interface TaskWithLinkedNotes extends TaskDetail {
  linked_notes: NoteSummary[];
}

export interface FocusSession {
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

export interface SettingsMap {
  theme: ThemePreference;
  default_focus_minutes: number;
  default_short_break_minutes: number;
  default_long_break_minutes: number;
  sound_enabled: boolean;
  week_starts_on: WeekStartsOn;
}

export interface SearchResult {
  entity_type: SearchEntityType;
  entity_id: string;
  title: string;
  snippet: string;
  tags: string[];
  project_id: string | null;
  updated_at: string;
}

export interface AnalyticsResponse {
  range: '7d' | '30d' | 'all';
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
