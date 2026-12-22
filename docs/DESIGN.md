# System & UI/UX Design — Dayframe

**Version:** 2.0 (Revised per Design Review)  
**App Name:** Dayframe (`dayframe`)  
**Status:** Updated for Re-Review  
**Source of Truth:** [docs/SRS.md](./SRS.md) | [docs/RESEARCH.md](./RESEARCH.md) | [docs/DESIGN_REVIEW.md](./DESIGN_REVIEW.md)

### Changelog (v1.0 → v2.0)
- **C-1:** Widened `focus_sessions.planned_minutes` `CHECK` to `1..600` for manual logs while keeping `1..180` on `/focus/start`; clarified `/focus/manual` timestamp & project inheritance.
- **C-2:** Specified exact `POST /api/v1/import/json` algorithm (FK delete/insert order, `merge` tag name collision remapping, active-timer normalization, and transactional `note_links` + `search_fts` rebuild).
- **M-1:** Standardized `tzOffsetMinutes` (`-840..840`) on `GET /api/v1/tasks` and `GET /api/v1/analytics` for local-day bucketing.
- **M-2:** Added `/tasks` (`AllTasksPage`) route and `Sidebar.tsx` collapsible `"Archived Projects"` section with `"Unarchive"`.
- **M-3:** Specified explicit `ORDER BY` clauses for `sort=priority` and `sort=due_date` (`NULL`s last).
- **M-4:** Specified `GET /api/v1/search` handling for empty `q` + `tag` filter and exclusion of archived notes/projects.
- **M-5:** Specified `jszip` in `server/package.json` and duplicate `<slug>.md` collision disambiguation.
- **M-6:** Defined `current_streak_days` and `avg_daily_focus_minutes` formulas in `GET /api/v1/analytics`.
- **m-1..m-4:** Clarified `react-markdown` + `remark-gfm` (no `rehype-raw`), zero-dep SVG charts, empty/self wiki-link guards, `useDebouncedSave` flush-on-unmount, `SQLITE_CONSTRAINT_UNIQUE` → `409` handling, root `package.json` ownership, and keyboard Kanban actions.

---

## 1. Architecture Overview & Directory Structure

### 1.1 High-Level Architecture

Dayframe is a local-first, single-user web application consisting of a **Fastify + TypeScript** backend API bound to `127.0.0.1` and a **React 18 + Vite + TypeScript + Tailwind CSS** SPA frontend, backed by an embedded **SQLite** database via Node.js v22's built-in `node:sqlite` (`DatabaseSync`).

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          Browser (Client SPA)                           │
│  React 18 + Vite + Tailwind CSS + Lucide Icons + React Markdown         │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌────────────────┐  │
│  │ TanStack     │ │ Focus Timer  │ │ Command      │ │ Theme & Local  │  │
│  │ Query Cache  │ │ Context/Hook │ │ Palette (⌘K) │ │ UI State       │  │
│  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └────────────────┘  │
└─────────┼────────────────┼────────────────┼─────────────────────────────┘
          │ HTTP/JSON (/api/v1/*, /api/health)
          │ (Vite dev proxy in dev; static-served by Fastify in prod)
┌─────────▼────────────────▼────────────────▼─────────────────────────────┐
│                    Fastify v5 API Server (127.0.0.1:3001)               │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ Zod Request Validation  │  Central Error Handler  │  Body Limits  │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌────────────────┐  │
│  │ Projects /   │ │ Focus Timer  │ │ Notes &      │ │ Search /       │  │
│  │ Tasks / Tags │ │ State Machine│ │ Wiki-Links   │ │ Analytics / IO │  │
│  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └───────┬────────┘  │
│         └────────────────┴────────────────┴─────────────────┘           │
│                                  │                                      │
│                    ┌─────────────▼──────────────┐                         │
│                    │  Repository / DB Layer   │                         │
│                    │  node:sqlite DatabaseSync│                         │
│                    │  WAL + FK + Transactions │                         │
│                    └─────────────┬──────────────┘                         │
└──────────────────────────────────┼──────────────────────────────────────┘
                                   │
                    ┌──────────────▼──────────────┐
                    │  ./data/dayframe.db (SQLite)│
                    │  + FTS5 Virtual Table       │
                    └─────────────────────────────┘
```

### 1.2 Key Architectural Decisions

1. **Zero Native C++ Build Dependencies:** Using `node:sqlite` (`DatabaseSync`) built into Node.js `v22.23.5` eliminates `better-sqlite3` / `node-gyp` compilation issues while providing synchronous, transactional, ACID-compliant SQLite + FTS5.
2. **Self-Contained `server/` and `client/` Workspaces:** To allow backend and frontend development to proceed in parallel with **zero file collisions**, `server/` and `client/` each maintain their own `package.json`, `tsconfig.json`, and `src/types/` matching the canonical contracts in Sections 3 & 4 of this document.
3. **Production Single-Origin Serving:** In development, Vite (`127.0.0.1:5173`) proxies `/api/*` to Fastify (`127.0.0.1:3001`). In production (`npm start`), Fastify serves the built `client/dist/` static assets via `@fastify/static` with SPA fallback to `index.html`, so the entire app runs on one port (`http://127.0.0.1:3001`).
4. **Authoritative Server-Side Timer & Transactional Accounting:** Focus timer elapsed time and task `actual_focus_minutes` are computed and persisted atomically on the backend so reloads, multiple tabs, and laptop sleep never cause drift or double-counting.

### 1.3 Directory Structure & Parallel File-Ownership Boundaries

```
dayframe/                          # (currently workspace root; renamed to dayframe at handoff)
├── package.json                   # Root npm workspace scripts (owned by coordinator setup)
├── .gitignore                     # Owned by coordinator setup
├── docs/
│   ├── RESEARCH.md                # Owned by @researcher (complete)
│   ├── SRS.md                     # Owned by @srs-author (complete)
│   ├── DESIGN.md                  # Owned by @architect (this document)
│   └── DESIGN_REVIEW.md           # Owned by @critic
├── server/                        # OWNED BY BACKEND DEVELOPER(S)
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── src/
│   │   ├── index.ts               # Server entrypoint (binds 127.0.0.1:3001)
│   │   ├── app.ts                 # Fastify factory (plugins, error handler, routes)
│   │   ├── config.ts              # Env vars (PORT, HOST, DAYFRAME_DB_PATH)
│   │   ├── db/
│   │   │   ├── connection.ts      # DatabaseSync init, PRAGMAs (WAL, FK)
│   │   │   ├── migrate.ts         # Versioned transactional migration runner
│   │   │   └── migrations/
│   │   │       └── 001_initial.sql
│   │   ├── types/
│   │   │   └── domain.ts          # Canonical backend DTOs & DB row types
│   │   ├── schemas/               # Zod request/response validation schemas
│   │   │   ├── common.ts
│   │   │   ├── projects.ts
│   │   │   ├── tasks.ts
│   │   │   ├── focus.ts
│   │   │   ├── notes.ts
│   │   │   ├── settings.ts
│   │   │   └── backup.ts
│   │   ├── services/              # Business logic & transactions
│   │   │   ├── search.service.ts  # FTS5 sync & safe query escaping
│   │   │   ├── tags.service.ts    # Tag upsert & association helpers
│   │   │   ├── projects.service.ts
│   │   │   ├── tasks.service.ts
│   │   │   ├── focus.service.ts   # Single-active-timer state machine
│   │   │   ├── notes.service.ts   # Wiki-link parser & backlink resolver
│   │   │   ├── analytics.service.ts
│   │   │   ├── settings.service.ts
│   │   │   └── backup.service.ts  # JSON export/import & Markdown ZIP export
│   │   ├── routes/                # Fastify route plugins
│   │   │   ├── health.ts
│   │   │   ├── projects.ts
│   │   │   ├── tasks.ts
│   │   │   ├── focus.ts
│   │   │   ├── notes.ts
│   │   │   ├── search.ts
│   │   │   ├── analytics.ts
│   │   │   ├── settings.ts
│   │   │   └── io.ts
│   │   └── utils/
│   │       ├── errors.ts          # AppError hierarchy & error envelope formatter
│   │       ├── slug.ts            # Deterministic slug & filename sanitizer
│   │       └── wikilink.ts        # [[Wiki-Link]] regex extractor
│   └── tests/
│       ├── helpers/
│       │   └── test-app.ts        # Temp/in-memory DB Fastify test harness
│       ├── unit/
│       │   ├── wikilink.test.ts
│       │   ├── focus-math.test.ts
│       │   └── search-escape.test.ts
│       └── integration/
│           ├── projects-tasks.test.ts
│           ├── focus-timer.test.ts
│           ├── notes-links.test.ts
│           ├── search-analytics.test.ts
│           └── export-import.test.ts
└── client/                        # OWNED BY FRONTEND DEVELOPER(S)
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts             # Dev proxy /api -> http://127.0.0.1:3001
    ├── index.html
    ├── tailwind.config.ts
    ├── postcss.config.js
    ├── src/
    │   ├── main.tsx
    │   ├── App.tsx                # Router, QueryClient, ErrorBoundary, Theme
    │   ├── index.css              # Tailwind base + CSS custom property tokens
    │   ├── types/
    │   │   └── api.ts             # Canonical frontend API types & error types
    │   ├── api/
    │   │   ├── client.ts          # Typed fetch wrapper + AbortController support
    │   │   ├── projects.ts
    │   │   ├── tasks.ts
    │   │   ├── focus.ts
    │   │   ├── notes.ts
    │   │   ├── search.ts
    │   │   ├── analytics.ts
    │   │   ├── settings.ts
    │   │   └── io.ts
    │   ├── state/
    │   │   ├── ThemeContext.tsx   # system/light/dark + immediate DOM class sync
    │   │   ├── FocusContext.tsx   # Polls/syncs active timer + 1s local tick + title bar
    │   │   └── ToastContext.tsx   # aria-live="polite" notifications
    │   ├── hooks/
    │   │   ├── useKeyboardShortcuts.ts
    │   │   ├── useLocalDate.ts    # YYYY-MM-DD local clock helper
    │   │   └── useDebouncedSave.ts
    │   ├── components/
    │   │   ├── layout/
    │   │   │   ├── AppShell.tsx       # Sidebar + Main + Drawer + Mobile nav
    │   │   │   ├── Sidebar.tsx
    │   │   │   ├── TopBar.tsx         # Quick capture trigger, Cmd+K button, active timer pill
    │   │   │   └── ErrorBoundary.tsx
    │   │   ├── common/
    │   │   │   ├── CommandPalette.tsx # Global Ctrl/Cmd+K modal
    │   │   │   ├── ConfirmDialog.tsx  # Accessible focus-trapped confirm modal
    │   │   │   ├── EmptyState.tsx
    │   │   │   ├── LoadingSkeleton.tsx
    │   │   │   ├── PriorityBadge.tsx
    │   │   │   └── TagChip.tsx
    │   │   ├── tasks/
    │   │   │   ├── QuickCaptureBar.tsx
    │   │   │   ├── TaskListView.tsx
    │   │   │   ├── TaskKanbanView.tsx
    │   │   │   ├── TaskRow.tsx
    │   │   │   └── TaskDetailDrawer.tsx # Subtasks, notes links, manual time log
    │   │   ├── focus/
    │   │   │   ├── FocusTimerWidget.tsx # Circular/compact timer + presets + task link
    │   │   │   ├── ActiveSessionConflictModal.tsx
    │   │   │   └── ManualTimeLogModal.tsx
    │   │   ├── notes/
    │   │   │   ├── NoteListSidebar.tsx
    │   │   │   ├── NoteEditorPane.tsx   # Edit / Split / Preview + auto-save indicator
    │   │   │   ├── MarkdownPreview.tsx  # XSS-safe renderer + [[wiki-link]] click handler
    │   │   │   └── NoteBacklinksPanel.tsx
    │   │   └── analytics/
    │   │       ├── KpiCard.tsx
    │   │       ├── FocusTrendChart.tsx
    │   │       └── ProjectBreakdownChart.tsx
    │   └── pages/
    │       ├── TodayPage.tsx
    │       ├── InboxPage.tsx
    │       ├── UpcomingPage.tsx
    │       ├── AllTasksPage.tsx
    │       ├── ProjectPage.tsx
    │       ├── NotesPage.tsx
    │       ├── AnalyticsPage.tsx
    │       └── SettingsPage.tsx
    └── tests/
        ├── setup.ts
        ├── TaskRow.test.tsx
        ├── FocusTimerWidget.test.tsx
        ├── CommandPalette.test.tsx
        └── MarkdownPreview.test.tsx
```

---

## 2. Database / Storage Schema & Migrations

### 2.1 SQLite Configuration & Pragmas

Executed on every database connection open in `server/src/db/connection.ts`:

```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
```

- **Database path:** `process.env.DAYFRAME_DB_PATH || path.resolve(process.cwd(), 'data/dayframe.db')`. Parent directory is created via `fs.mkdirSync(dir, { recursive: true })` if absent.
- **IDs:** UUID v4 (`crypto.randomUUID()`) stored as `TEXT PRIMARY KEY`.
- **Timestamps:** ISO-8601 UTC (`new Date().toISOString()`).
- **Calendar Dates:** Local `YYYY-MM-DD` strings for `due_date` and `scheduled_date`.

### 2.2 Migration Strategy

A `schema_migrations` table tracks applied SQL migrations:

```sql
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);
```

On server startup, `migrate.ts` reads sorted `.sql` files from `server/src/db/migrations/` (e.g., `001_initial.sql`), skips any `version` already in `schema_migrations`, and executes each pending migration inside `BEGIN IMMEDIATE ... COMMIT` (rolling back on error).

### 2.3 Complete Initial Schema (`001_initial.sql`)

```sql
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
  due_date TEXT,           -- YYYY-MM-DD or NULL
  scheduled_date TEXT,     -- YYYY-MM-DD or NULL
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
  last_resumed_at TEXT,     -- Set when status='running'; NULL when paused/ended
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
```

### 2.4 FTS5 & Wiki-Link Synchronization Rules

1. **FTS5 Sync (`search.service.ts`):**
   - Executed inside the same transaction as any `create`, `update`, or `delete` of a `project`, `task`, or `note`.
   - `upsertSearchEntry(db, entityType, entityId, title, body, tags)`: executes `DELETE FROM search_fts WHERE entity_type = ? AND entity_id = ?` followed by `INSERT INTO search_fts (entity_type, entity_id, title, body, tags_text) VALUES (?, ?, ?, ?, ?)`.
   - `removeSearchEntry(db, entityType, entityId)`: executes `DELETE FROM search_fts WHERE entity_type = ? AND entity_id = ?`.
   - Search query escaping: user query `q` is split on whitespace into tokens, each stripped of `"` and wrapped as `"${token}"*` so special punctuation (`-`, `:`, `(`, `)`) cannot cause FTS5 syntax errors.
2. **Wiki-Link Resolution (`notes.service.ts`):**
   - Regex `/\[\[([^\]\n|]+?)(?:\|[^\]\n]+?)?\]\]/g` extracts unique `raw_title` targets: each match is `.trim()`med, empty/whitespace-only targets (e.g., `[[]]`, `[[ | alias]]`) are discarded, and targets are deduplicated case-insensitively.
   - On note `create`/`update`:
     1. Replace all outgoing `note_links` for `source_note_id = note.id`, **excluding** any `raw_title` matching `note.title` (`COLLATE NOCASE`, preventing self-links even after a rename), and resolving each `raw_title` via `SELECT id FROM notes WHERE title = ? COLLATE NOCASE AND id != ? LIMIT 1`.
     2. Resolve any *existing* `note_links` from *other* notes pointing to this note's new title: `UPDATE note_links SET target_note_id = ? WHERE raw_title = ? COLLATE NOCASE AND source_note_id != ?`.
     3. If a note was renamed (`oldTitle !== newTitle`), re-resolve any `note_links` whose `raw_title = oldTitle COLLATE NOCASE` (setting `target_note_id` to another note matching `oldTitle` if one exists, or `NULL`).

---

## 3. API Endpoints & Contracts

### 3.1 Conventions & Error Envelope

- **Base URL:** `/api/v1` (plus `/api/health`)
- **Content-Type:** `application/json; charset=utf-8` (except export downloads)
- **Body Limits:** `1 MiB` (`1048576` bytes) default; `10 MiB` (`10485760` bytes) specifically on `POST /api/v1/import/json`.
- **Standard Error Envelope:**
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Human-readable error summary",
      "details": {}
    }
  }
  ```
- **Standard Error Codes:**
  - `400` `BAD_REQUEST` — Malformed JSON or missing required query parameter
  - `422` `VALIDATION_ERROR` — Zod schema validation failure (`details.issues` contains field-level Zod issues)
  - `404` `NOT_FOUND` — Entity ID does not exist
  - `409` `CONFLICT` — Active timer already exists (`details.activeSession`), invalid timer state transition, or duplicate constraint
  - `500` `INTERNAL_ERROR` — Unexpected server error (no stack trace in response)

### 3.2 Endpoint Specifications

#### Health
- **`GET /api/health`** → `200 OK`
  ```json
  { "status": "ok", "db": "connected", "version": "1.0.0", "timestamp": "2026-12-22T16:30:00.000Z" }
  ```

#### Projects (`/api/v1/projects`)
- **`GET /api/v1/projects?includeArchived=false`** → `200 OK`
  - Returns `{ projects: ProjectWithCounts[] }` where each project includes `active_task_count` and `note_count`.
- **`POST /api/v1/projects`** → `201 Created`
  - Body: `{ name: string (1..100, trimmed), description?: string, color?: string (hex #RRGGBB) }`
  - Returns `{ project: Project }`.
- **`PATCH /api/v1/projects/:id`** → `200 OK`
  - Body: `{ name?, description?, color?, archived?: boolean, sort_order?: number }`
  - Returns `{ project: Project }`.
- **`DELETE /api/v1/projects/:id`** → `200 OK`
  - Sets `project_id = NULL` on associated `tasks`, `notes`, and `focus_sessions`.
  - Returns `{ deleted: true, id: string }`.

#### Tasks (`/api/v1/tasks`)
- **`GET /api/v1/tasks`** → `200 OK`
  - Query params:
    - `view`: `'today' | 'inbox' | 'upcoming' | 'all'` (default `'all'`)
    - `today`: `YYYY-MM-DD` (defaults to server UTC date if omitted)
    - `tzOffsetMinutes`: integer `-840..840` (matches JS `new Date().getTimezoneOffset()`, default `0`). Used with `today` to compute exact UTC window `[localDayStartUtc, localDayEndUtc)` for `completed_at`.
    - `projectId`: UUID
    - `status`: `'todo' | 'in_progress' | 'done'`
    - `priority`: `'low' | 'medium' | 'high' | 'urgent'`
    - `tag`: string
    - `sort`: `'sort_order' | 'priority' | 'due_date' | 'created_at'` (default `'sort_order'`)
  - View SQL semantics:
    - `today`: `scheduled_date = :today OR (due_date <= :today AND status != 'done') OR (status = 'done' AND completed_at >= :localDayStartUtc AND completed_at < :localDayEndUtc)`
    - `inbox`: `status != 'done' AND project_id IS NULL AND scheduled_date IS NULL`
    - `upcoming`: `status != 'done' AND (due_date > :today OR scheduled_date > :today)`
  - Sort SQL semantics:
    - `sort_order`: `sort_order ASC, created_at ASC`
    - `priority`: `CASE priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC, sort_order ASC`
    - `due_date`: `due_date IS NULL ASC, due_date ASC, sort_order ASC`
    - `created_at`: `created_at DESC`
  - Returns `{ tasks: TaskDetail[] }` (each task includes `tags: Tag[]`, `subtasks: Subtask[]`, `project?: { id, name, color }`, `note_count: number`).
- **`POST /api/v1/tasks`** → `201 Created`
  - Body: `{ title (1..250, trimmed), description?, status?, priority?, due_date?, scheduled_date?, estimated_minutes?, project_id?, tags?: string[] }`
  - Returns `{ task: TaskDetail }`.
- **`GET /api/v1/tasks/:id`** → `200 OK`
  - Returns `{ task: TaskDetail & { linked_notes: NoteSummary[] } }`.
- **`PATCH /api/v1/tasks/:id`** → `200 OK`
  - Body: partial task fields + optional `tags?: string[]`.
  - Lifecycle: if `status` transitions to `'done'`, sets `completed_at = now` (unless already set); if transitioning out of `'done'`, sets `completed_at = null`.
  - Returns `{ task: TaskDetail }`.
- **`DELETE /api/v1/tasks/:id`** → `200 OK`
  - Cascades `subtasks`, `task_tags`, `task_notes`; sets `task_id = NULL` on `focus_sessions`; removes FTS entry.
  - Returns `{ deleted: true, id: string }`.
- **`POST /api/v1/tasks/reorder`** → `200 OK`
  - Body: `{ items: Array<{ id: string, sort_order: number, status?: TaskStatus }> }`
  - Updates inside transaction. Returns `{ updated: number }`.

#### Subtasks & Task-Note Links
- **`POST /api/v1/tasks/:id/subtasks`** → `201 Created` (`{ title (1..250) }`) → `{ subtask }`
- **`PATCH /api/v1/tasks/:id/subtasks/:subtaskId`** → `200 OK` (`{ title?, completed?, sort_order? }`) → `{ subtask }`
- **`DELETE /api/v1/tasks/:id/subtasks/:subtaskId`** → `200 OK` → `{ deleted: true }`
- **`POST /api/v1/tasks/:id/notes/:noteId`** → `201 Created` (idempotent `INSERT OR IGNORE`) → `{ linked: true }`
- **`DELETE /api/v1/tasks/:id/notes/:noteId`** → `200 OK` → `{ linked: false }`

#### Focus Timer (`/api/v1/focus`)
Every focus response returns a `FocusSessionView` with server-computed `elapsed_seconds` and `remaining_seconds`:
```ts
interface FocusSessionView {
  id: string;
  task_id: string | null;
  project_id: string | null;
  task_title: string | null;
  project_name: string | null;
  mode: 'focus' | 'short_break' | 'long_break';
  planned_minutes: number;
  actual_seconds: number;       // persisted base seconds
  elapsed_seconds: number;      // authoritative live elapsed seconds
  remaining_seconds: number;    // max(0, planned_minutes * 60 - elapsed_seconds)
  status: 'running' | 'paused' | 'completed' | 'cancelled';
  started_at: string;
  last_resumed_at: string | null;
  paused_at: string | null;
  ended_at: string | null;
  notes: string;
}
```
- **`GET /api/v1/focus/active`** → `200 OK`: `{ session: FocusSessionView | null }`
- **`GET /api/v1/focus/sessions?limit=50&taskId=...&projectId=...`** → `200 OK`: `{ sessions: FocusSessionView[] }`
- **`POST /api/v1/focus/start`** → `201 Created` (or `409 Conflict` if active session exists)
  - Body: `{ mode: 'focus'|'short_break'|'long_break', planned_minutes: number (1..180), task_id?: string | null, project_id?: string | null, notes?: string }`
  - If `task_id` is provided and `project_id` is omitted, inherits `task.project_id`.
  - Catches `SQLITE_CONSTRAINT_UNIQUE` on `idx_focus_single_active` (in addition to pre-check) and returns `409 Conflict` with `{ details: { activeSession } }` so concurrent start requests are race-safe.
- **`POST /api/v1/focus/:id/pause`** → `200 OK` (or `409` if not `running`)
- **`POST /api/v1/focus/:id/resume`** → `200 OK` (or `409` if not `paused`)
- **`POST /api/v1/focus/:id/complete`** → `200 OK` (or `409` if not `running` or `paused`)
  - Body: `{ notes?: string }`
  - Inside transaction: finalizes `actual_seconds`, sets `status = 'completed'`, `ended_at = now`. If `mode === 'focus' && task_id`, increments `tasks.actual_focus_minutes` by `actual_seconds >= 30 ? Math.max(1, Math.round(actual_seconds / 60)) : 0`.
  - Returns `{ session: FocusSessionView, task_actual_focus_minutes: number | null }`.
- **`POST /api/v1/focus/:id/cancel`** → `200 OK` (or `409` if already `completed` or `cancelled`)
- **`POST /api/v1/focus/manual`** → `201 Created`
  - Body: `{ task_id?: string | null, project_id?: string | null, minutes: number (1..600), ended_at?: string (ISO, default now), notes?: string }`
  - Sets `planned_minutes = minutes`, `actual_seconds = minutes * 60`, `started_at = new Date(Date.parse(ended_at) - minutes * 60000).toISOString()`, `status = 'completed'`. If `task_id` is provided and `project_id` is omitted, inherits `task.project_id`.
  - Inserts the `completed` focus session and increments `tasks.actual_focus_minutes` atomically if `task_id` is set.

#### Notes (`/api/v1/notes`)
- **`GET /api/v1/notes?projectId=...&tag=...&archived=false&pinned=...`** → `200 OK`
  - Returns `{ notes: NoteSummary[] }` (includes `tags`, `backlink_count`, `linked_task_count`, `excerpt`).
- **`POST /api/v1/notes`** → `201 Created`
  - Body: `{ title (1..200, trimmed), content?: string, project_id?: string | null, tags?: string[], pinned?: boolean, task_id?: string }` (if `task_id` provided, atomically links note to task!).
- **`GET /api/v1/notes/:id`** → `200 OK`
  - Returns `{ note: NoteDetail }` including `tags`, `outgoing_links: Array<{ raw_title, target_note_id, target_title }>`, `backlinks: Array<{ source_note_id, source_title, updated_at }>`, `linked_tasks: Array<{ id, title, status, priority }>`.
- **`PATCH /api/v1/notes/:id`** → `200 OK`
  - Body: `{ title?, content?, project_id?, tags?, pinned?, archived? }`
  - Rebuilds `note_links` and `search_fts` transactionally.
- **`DELETE /api/v1/notes/:id`** → `200 OK` → `{ deleted: true, id }`

#### Search, Analytics, Settings, Export/Import
- **`GET /api/v1/search?q=...&type=all|task|note|project&tag=...&limit=30`** → `200 OK`
  - **Archived Exclusion:** Archived notes (`notes.archived = 1`) and archived projects (`projects.archived = 1`) are excluded from search results.
  - **Non-empty `q`:** Queries `search_fts` joined with `tasks`/`notes`/`projects`, filtering `archived = 0`, and if `tag` is provided, additionally filtering by exact tag match (`tags.name = ? COLLATE NOCASE`).
  - **Empty `q` + non-empty `tag`:** Queries `tasks` and `notes` directly by exact tag match (`tags.name = ? COLLATE NOCASE`, excluding `notes.archived = 1`), skipping FTS5 `MATCH`.
  - **Empty `q` + no `tag`:** Returns `{ results: [] }`.
  - Returns `{ results: Array<{ entity_type, entity_id, title, snippet, tags, project_id, updated_at }> }`.
- **`GET /api/v1/analytics?range=7d|30d|all&today=YYYY-MM-DD&tzOffsetMinutes=0`** → `200 OK`
  - `tzOffsetMinutes` (`-840..840`, default `0`) buckets `focus_sessions.ended_at` and `tasks.completed_at` into local `YYYY-MM-DD` dates.
  - **Metric Definitions:**
    - `current_streak_days`: Consecutive local calendar days with `>= 1` focus minute ending on `today` (or ending on `yesterday` if `today` currently has `0` focus minutes).
    - `avg_daily_focus_minutes`: `Math.round(total_focus_minutes / window_days)` where `window_days` is `7` (`7d`), `30` (`30d`), or `Math.max(1, days_since_first_session_inclusive)` (`all`).
  - Returns:
    ```json
    {
      "range": "7d",
      "kpis": {
        "total_focus_minutes": 340,
        "completed_tasks": 14,
        "avg_daily_focus_minutes": 49,
        "current_streak_days": 5
      },
      "daily_series": [{ "date": "2026-12-22", "focus_minutes": 75, "completed_tasks": 3 }],
      "project_breakdown": [{ "project_id": "...", "project_name": "...", "color": "#4F46E5", "focus_minutes": 180 }],
      "estimate_vs_actual": [{ "task_id": "...", "title": "...", "estimated_minutes": 60, "actual_focus_minutes": 75 }]
    }
    ```
- **`GET /api/v1/settings`** → `200 OK` (returns all settings merged with defaults)
- **`PATCH /api/v1/settings`** → `200 OK` (validates known keys: `theme`, `default_focus_minutes`, `default_short_break_minutes`, `default_long_break_minutes`, `sound_enabled`, `week_starts_on`)
- **`GET /api/v1/export/json`** → `200 OK` (`Content-Disposition: attachment; filename="dayframe-backup-YYYY-MM-DD.json"`)
- **`GET /api/v1/export/markdown`** → `200 OK` (`Content-Type: application/zip`, `Content-Disposition: attachment; filename="dayframe-notes-YYYY-MM-DD.zip"`)
  - Generated via `jszip` (pure JS, listed in `server/package.json`). Each note is written as `<slug>.md` with YAML frontmatter; duplicate slugs within the export are disambiguated (`<slug>-2.md`, `<slug>-3.md`, etc.).
- **`POST /api/v1/import/json`** → `200 OK`
  - Body: `{ mode: 'replace' | 'merge', data: DayframeBackupPayload }`
  - Validated strictly with Zod before mutating DB; executes inside `BEGIN IMMEDIATE ... COMMIT`:
    1. **Replace Delete Order:** If `mode === 'replace'`, delete in reverse FK order: `task_notes`, `note_links`, `note_tags`, `task_tags`, `subtasks`, `focus_sessions`, `notes`, `tasks`, `tags`, `projects`, `settings`, `search_fts`.
    2. **Tag Name Collision Remapping (`merge`):** Match incoming `tags` by `name COLLATE NOCASE`. If a tag with that name exists, map `importedTagId -> existingTagId`; otherwise insert and map to its `id`. Remap `task_tags` and `note_tags` using this map.
    3. **Active Timer Normalization:** Normalize any imported `focus_sessions` with `status IN ('running', 'paused')` to `'cancelled'` in `merge` mode (and in `replace` mode if more than one active session exists, keep at most the first or normalize extras to `'cancelled'`) so `idx_focus_single_active` is never violated.
    4. **FK Insertion Order:** Insert `projects` → `tasks` → `subtasks` → `notes` → `tags` → `task_tags` → `note_tags` → `task_notes` → `focus_sessions` → `settings` (`INSERT OR IGNORE` in `merge` mode).
    5. **Derived Index Rebuild:** Rebuild `note_links` (from all `notes`) and `search_fts` (from all `projects`, `tasks`, `notes`) before `COMMIT`.
  - Returns `{ mode, summary: { projects: { imported, skipped }, tasks: { imported, skipped }, notes: { imported, skipped }, focus_sessions: { imported, skipped } } }`.

---

## 4. Frontend Component Hierarchy, State Management & UX Design System

### 4.1 Routing & Page Hierarchy

Using `react-router-dom` v6 (`BrowserRouter` or `HashRouter` — `BrowserRouter` with Fastify SPA fallback):
- `/` → redirects to `/today`
- `/today` → `TodayPage` (Default landing view: date header, KPI strip, Focus Timer widget, Quick Capture, Overdue + Today tasks, Recent/Pinned Notes)
- `/inbox` → `InboxPage` (Unscheduled/unassigned tasks + List/Kanban toggle)
- `/upcoming` → `UpcomingPage` (Chronologically grouped future tasks)
- `/tasks` → `AllTasksPage` (All tasks across projects with status, priority, tag, project filters, sort selector, and List/Kanban toggle)
- `/projects/:projectId` → `ProjectPage` (Project header + List/Kanban tasks + Project notes tab; `Sidebar.tsx` also includes a collapsible `"Archived Projects"` section with an `"Unarchive"` action)
- `/notes` & `/notes/:noteId` → `NotesPage` (2-pane: NoteListSidebar + NoteEditorPane + NoteBacklinksPanel)
- `/analytics` → `AnalyticsPage` (Range selector `7d|30d|all`, KPI cards, FocusTrendChart, ProjectBreakdownChart, Estimate vs Actual table)
- `/settings` → `SettingsPage` (Theme, timer defaults, sound, week start, JSON/Markdown export, JSON restore)

### 4.2 State Management

1. **Server State (`@tanstack/react-query`):**
   - Query keys: `['projects']`, `['tasks', filters]`, `['task', id]`, `['notes', filters]`, `['note', id]`, `['focus', 'active']`, `['analytics', range]`, `['settings']`, `['search', q, type]`.
   - Mutations invalidate affected keys optimistically or on settle (e.g., completing a focus session invalidates `['focus', 'active']`, `['tasks']`, `['analytics']`).
2. **Focus Timer State (`FocusContext.tsx`):**
   - Hydrates from `GET /api/v1/focus/active` on mount and on `window` `focus` / `visibilitychange` events.
   - Runs a 1-second `setInterval` only while `session?.status === 'running'`, computing `remainingSeconds` from `Date.now()` vs `session.last_resumed_at` + `session.actual_seconds` so browser tab throttling never causes clock drift.
   - Updates `document.title` (e.g., `24:15 • Task Title — Dayframe`) while running.
   - Plays an optional Web Audio API chime (no external audio files needed!) and triggers `aria-live="polite"` announcement when `remainingSeconds` hits `0`.
3. **Theme State (`ThemeContext.tsx`):**
   - Syncs `theme` (`system` | `light` | `dark`) from settings + `localStorage` cache (to prevent flash of wrong theme on load) and toggles `.dark` on `document.documentElement`.
4. **Markdown, Charts & Auto-Save Implementation Details:**
   - **XSS-Safe Markdown (`MarkdownPreview.tsx`):** Uses `react-markdown` + `remark-gfm` **without** `rehype-raw` (so raw HTML tags are escaped, never injected) plus a custom `urlTransform` blocking `javascript:` / `data:` URLs.
   - **Charts (`FocusTrendChart.tsx`, `ProjectBreakdownChart.tsx`):** Implemented as lightweight, zero-dependency responsive SVG components styled with Tailwind/CSS color tokens.
   - **Auto-Save (`useDebouncedSave.ts`):** Debounces edits (600ms), sequences/aborts stale in-flight `PATCH` requests via `AbortController`, and flushes any pending dirty edits immediately on note switch or component unmount.
   - **Kanban Accessibility (`TaskKanbanView.tsx`):** Every Kanban card provides keyboard-accessible status quick-move actions (e.g., `"Move to Todo / In Progress / Done"` menu/buttons) in addition to pointer drag-and-drop.

### 4.3 Visual & UX Design System

#### Layout & Breakpoints
- **Desktop (`>= 1024px`):** Fixed collapsible Left Sidebar (`240px` expanded, `64px` collapsed), flexible Main Content Pane (`max-w-6xl mx-auto px-6 py-6`), and optional right `TaskDetailDrawer` (`420px` slide-over).
- **Tablet (`768px–1023px`):** Collapsible overlay Sidebar + full-width Main Pane.
- **Mobile (`< 768px`):** Top header with menu drawer trigger + persistent bottom navigation bar (`Today`, `Inbox`, `Notes`, `More`) + compact floating active-timer bar.

#### Typography
- **UI Sans:** `Inter, ui-sans-serif, system-ui, -apple-system, sans-serif` (system fallback requires zero external CDN).
- **Monospace (timer digits, code blocks, shortcuts):** `JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace` with `tabular-nums` on all timer readouts and metrics.
- **Type Scale:** Page Title `24px / 700`, Section Heading `16px / 600`, Body `14px / 400`, Metadata/Labels `12px / 500`.

#### Color Tokens (WCAG 2.1 AA Compliant `>= 4.5:1` Text Contrast)

| Token | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| `--bg-canvas` | `#F8FAFC` | `#0B0F19` | App background |
| `--bg-surface` | `#FFFFFF` | `#111827` | Cards, editor, drawers |
| `--bg-subtle` | `#F1F5F9` | `#1E293B` | Sidebar, hover rows, code bg |
| `--border-default` | `#E2E8F0` | `#293548` | Dividers, card borders |
| `--text-primary` | `#0F172A` | `#F8FAFC` | Primary headings & body |
| `--text-secondary` | `#475569` | `#94A3B8` | Metadata, labels, timestamps |
| `--accent-primary` | `#4F46E5` | `#6366F1` | Primary CTA, active nav, focus ring |
| `--accent-success` | `#059669` | `#10B981` | Completed tasks, saved badge |
| `--accent-warning` | `#D97706` | `#F59E0B` | High priority, overtime timer |
| `--accent-danger` | `#DC2626` | `#EF4444` | Urgent priority, overdue, delete |

#### Keyboard Shortcuts
| Shortcut | Scope | Action |
|---|---|---|
| `Ctrl/Cmd + K` | Global | Open/close Command Palette |
| `N` | Global (outside inputs) | Focus Quick Capture bar |
| `G` then `T` / `I` / `U` / `N` / `A` | Global (outside inputs) | Navigate to Today / Inbox / Upcoming / Notes / Analytics |
| `Ctrl/Cmd + S` | Note Editor | Force immediate save |
| `Esc` | Modals / Drawers | Close active modal/drawer and restore trigger focus |

#### Empty, Loading & Error States
- **Loading:** Structural `LoadingSkeleton` matching task rows, note cards, and KPI cards (no jarring layout shift).
- **Empty States:** Contextual `EmptyState` with icon, clear explanation, and 1 primary CTA (e.g., Today view with 0 tasks → `"All clear for today"` + `"Add a task"` / `"Open Inbox"`).
- **Error States:**
  - Inline API error banner with `"Retry"` button for failed data fetches.
  - Top-level `ErrorBoundary` around each page route with `"Reload View"` recovery action.
  - `ActiveSessionConflictModal` on `409 Conflict` when starting a timer while one is active, offering `"Complete Current & Start New"` or `"Cancel Current & Start New"`.

---

## 5. Test Strategy

### 5.1 Backend Unit & Integration Tests (`server/tests/`, Vitest)
- **Unit Tests:**
  - `wikilink.test.ts`: Extraction of `[[Title]]`, `[[Title|Alias]]`, deduplication, self-link exclusion.
  - `focus-math.test.ts`: Elapsed/remaining calculation across pause/resume, overtime clamping, `>= 30s` rounding rule.
  - `search-escape.test.ts`: FTS5 query sanitizer with punctuation (`C++`, `foo:bar`, `(test)`).
- **Integration Tests (using `fastify.inject()` + isolated temp SQLite DB per suite):**
  - `projects-tasks.test.ts`: Project archive/unarchive/delete (`SET NULL` preservation), task CRUD, subtasks, Today/Inbox/Upcoming view filters, reorder.
  - `focus-timer.test.ts`: Full lifecycle (`start` → `pause` → `resume` → `complete`), `409` on concurrent `start`, `409` on duplicate `complete`, atomic `actual_focus_minutes` increment, manual log.
  - `notes-links.test.ts`: Note CRUD, `[[wiki-link]]` resolution, note rename updating incoming `note_links`, task-note bidirectional linking.
  - `search-analytics.test.ts`: FTS5 search across tasks/notes/projects, analytics KPIs & streak calculation.
  - `export-import.test.ts`: JSON export -> wipe/restore (`replace` & `merge`), malformed JSON rejection (`422`), Markdown ZIP export frontmatter verification.

### 5.2 Frontend Component Tests (`client/tests/`, Vitest + React Testing Library)
- `TaskRow.test.tsx`: Toggle completion, priority badge, subtask count (`2/5`), keyboard accessibility.
- `FocusTimerWidget.test.tsx`: Preset selection, countdown rendering, conflict modal on `409`.
- `CommandPalette.test.tsx`: `Ctrl/Cmd+K` open, arrow navigation, `Esc` close & focus restore.
- `MarkdownPreview.test.tsx`: Safe rendering (strips `<script>` and `javascript:` links), resolved vs. unresolved `[[wiki-link]]` rendering and click callbacks.

### 5.3 End-to-End Smoke Verification
- Start the full production/dev server against a clean temporary `DAYFRAME_DB_PATH`, verify `GET /api/health`, exercise the core user journey (create project → create task → start/complete focus timer → create linked note with `[[wiki-link]]` → search via FTS5 → export JSON backup), and verify `client/` builds cleanly (`npm run build`) with zero TypeScript errors.
