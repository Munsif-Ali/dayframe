-- Projects
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100),
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#4F46E5',
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_projects_archived_order ON projects(archived, sort_order, created_at);

-- Tasks
CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 250),
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo', 'in_progress', 'done')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high', 'urgent')),
  due_date TEXT,
  scheduled_date TEXT,
  estimated_minutes INTEGER CHECK(estimated_minutes IS NULL OR estimated_minutes > 0),
  actual_focus_minutes INTEGER NOT NULL DEFAULT 0 CHECK(actual_focus_minutes >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_project ON tasks(project_id);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_tasks_scheduled_date ON tasks(scheduled_date);
CREATE INDEX idx_tasks_completed_at ON tasks(completed_at);

-- Subtasks
CREATE TABLE subtasks (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 250),
  completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_subtasks_task_order ON subtasks(task_id, sort_order);

-- Tags (case-insensitive unique names)
CREATE TABLE tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK(length(trim(name)) BETWEEN 1 AND 50),
  color TEXT NOT NULL DEFAULT '#64748B',
  created_at TEXT NOT NULL
);

CREATE TABLE task_tags (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, tag_id)
);

-- Notes
CREATE TABLE notes (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 200),
  slug TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0 CHECK(pinned IN (0, 1)),
  archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_notes_title_nocase ON notes(title COLLATE NOCASE);
CREATE INDEX idx_notes_project ON notes(project_id);
CREATE INDEX idx_notes_pinned_updated ON notes(archived, pinned DESC, updated_at DESC);

CREATE TABLE note_tags (
  note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (note_id, tag_id)
);

-- Materialized [[wiki-link]] graph
CREATE TABLE note_links (
  source_note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  target_note_id TEXT REFERENCES notes(id) ON DELETE SET NULL,
  raw_title TEXT NOT NULL COLLATE NOCASE,
  PRIMARY KEY (source_note_id, raw_title)
);

CREATE INDEX idx_note_links_target ON note_links(target_note_id);
CREATE INDEX idx_note_links_raw_title ON note_links(raw_title COLLATE NOCASE);

-- Bidirectional Task <-> Note association
CREATE TABLE task_notes (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, note_id)
);

CREATE INDEX idx_task_notes_note ON task_notes(note_id);

-- Focus Sessions
CREATE TABLE focus_sessions (
  id TEXT PRIMARY KEY,
  task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  mode TEXT NOT NULL CHECK(mode IN ('focus', 'short_break', 'long_break')),
  planned_minutes INTEGER NOT NULL CHECK(planned_minutes BETWEEN 1 AND 600),
  actual_seconds INTEGER NOT NULL DEFAULT 0 CHECK(actual_seconds >= 0),
  status TEXT NOT NULL CHECK(status IN ('running', 'paused', 'completed', 'cancelled')),
  started_at TEXT NOT NULL,
  last_resumed_at TEXT,
  paused_at TEXT,
  ended_at TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX idx_focus_status ON focus_sessions(status);
CREATE INDEX idx_focus_started_at ON focus_sessions(started_at);
CREATE INDEX idx_focus_project ON focus_sessions(project_id);

-- Database-enforced invariant: at most ONE running or paused session at any time (FR-7)
CREATE UNIQUE INDEX idx_focus_single_active
  ON focus_sessions ((1))
  WHERE status IN ('running', 'paused');

-- Settings (Key-Value JSON)
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Full-Text Search (FTS5)
CREATE VIRTUAL TABLE search_fts USING fts5(
  entity_type UNINDEXED,
  entity_id UNINDEXED,
  title,
  body,
  tags_text,
  tokenize = 'unicode61'
);
