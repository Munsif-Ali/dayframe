# Software Requirements Specification (SRS) — Dayframe

**Version:** 1.0  
**App Name:** Dayframe  
**Project Folder Slug:** `dayframe`  
**Status:** Ready for Architecture & UI/UX Design  

---

## 1. Purpose, Scope, and Application Identity

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the functional, non-functional, data persistence, and interface requirements for **Dayframe**, a 100% local-first daily execution, deep-work focus timer, and linked Markdown knowledge workbench.

Dayframe eliminates context switching between separate task managers, Pomodoro timers, and note-taking apps by uniting them in a single, keyboard-first web application backed by a local SQLite database.

### 1.2 Folder & Application Naming
- **Display Name:** `Dayframe`
- **Project Folder Slug:** `dayframe`
- **Runtime Binding:** Local loopback (`127.0.0.1`) by default; zero cloud dependencies, zero external API keys, and zero telemetry.

### 1.3 Scope

#### In-Scope
- Project and task management (Inbox, Today, Upcoming, Backlog, Project List & Kanban views, priorities, tags, subtasks, estimated vs. actual focus time).
- Reload-safe focus timer (Pomodoro, Deep Work, custom durations, breaks) linked directly to tasks and projects, plus manual time logging.
- Linked Markdown notes with live split preview, `[[wiki-link]]` parsing, automatic backlinks, task-to-note associations, and full-text search.
- Unified **Today** dashboard and **Review & Analytics** view (focus time trends, task completion, project breakdown, daily consistency).
- Keyboard-first UX with a global `Ctrl/Cmd+K` Command Palette and quick capture.
- Full workspace data portability via JSON export/import and Markdown export.

#### Out-of-Scope
- Multi-user accounts, authentication/login, or real-time collaboration.
- Cloud synchronization, third-party SaaS integrations (Google Calendar, Notion, Jira, etc.), or paid external AI APIs.
- Native mobile/desktop binaries (delivered as a local web app running in modern desktop/mobile browsers).
- Arbitrary shell command execution or OS-level automation.

### 1.4 Target Environment
- **Backend Runtime:** Node.js `v22.23.5+` with built-in `node:sqlite` (`DatabaseSync`) and TypeScript.
- **Frontend:** React 18 + Vite + TypeScript + Tailwind CSS.
- **Browser Support:** Modern Chromium, Firefox, and Safari (latest 2 major versions).

---

## 2. User Personas & Use Cases

### 2.1 User Personas

1. **Alex — Senior Software Engineer**
   - **Profile:** Works on multiple engineering initiatives daily, values keyboard shortcuts (`Ctrl/Cmd+K`), hates bloated SaaS tools, and wants to keep project notes and task execution private on-disk.
   - **Pain Points:** Loses track of how long tasks actually take; technical scratchpads live in random Markdown files disconnected from daily tasks.
   - **Goals:** Triage today's top tasks in under 2 minutes, run 50-minute deep-work blocks tied to specific tasks, and jot down architecture/debug notes linked to those tasks.

2. **Maya — Graduate Researcher & Solo Maker**
   - **Profile:** Balances reading, writing, and coding sprints; prefers structured Pomodoro intervals and weekly self-reviews.
   - **Pain Points:** Needs to connect literature notes via `[[wiki-links]]`, track focus hours per project, and own her data in portable JSON/Markdown formats.
   - **Goals:** Maintain a clean knowledge graph of notes, review weekly focus output, and export backups before major milestones.

### 2.2 Core Use Cases

| ID | Use Case | Primary Actor | Flow Summary |
|---|---|---|---|
| **UC-1** | **Morning Triage & Today Planning** | Alex | Opens Today view, reviews overdue/scheduled tasks, pulls 3–5 priority items from Inbox/Projects into Today, sets estimated minutes. |
| **UC-2** | **Deep-Work Focus Execution** | Alex / Maya | Selects a task, starts a 25m or 50m focus timer, reloads browser mid-session without losing elapsed time, completes session; task `actual_focus_minutes` updates automatically. |
| **UC-3** | **Linked Note Capture & Backlinks** | Maya | Opens or creates a Markdown note from a task, writes `[[Architecture Notes]]`, clicks the wiki-link to navigate/create the target note, and inspects Backlinks. |
| **UC-4** | **Command Palette Quick Capture** | Alex | Presses `Ctrl/Cmd+K` from anywhere, creates a quick task or jumps directly to a note/project without touching the mouse. |
| **UC-5** | **Daily/Weekly Review & Analytics** | Maya | Opens Analytics view to inspect 7-day/30-day focus minutes, completed tasks, project time distribution, and daily streak. |
| **UC-6** | **Data Backup & Restore** | Alex / Maya | Exports full workspace as JSON (or notes as Markdown) and restores from a JSON backup with validation feedback. |

---

## 3. Functional Requirements

### 3.1 Projects & Organization

#### FR-1: Project Management (`Must`)
Users shall be able to create, view, edit, archive/unarchive, and delete projects.
- **Acceptance Criteria:**
  1. Creating a project requires a non-empty `name` (1–100 chars) and accepts optional `description` and `color` (hex or predefined palette token).
  2. Archiving a project hides it from the active sidebar navigation and project pickers for new tasks while preserving all historical tasks, notes, and focus sessions.
  3. Unarchiving restores the project to active views.
  4. Deleting a project requires confirmation and sets `project_id = NULL` on associated tasks, notes, and focus sessions (preserving user work rather than silently destroying it), unless the user explicitly chooses cascade deletion or tasks remain in Inbox.

### 3.2 Tasks & Subtasks

#### FR-2: Task CRUD & Lifecycle (`Must`)
Users shall be able to create, read, update, complete, reopen, and delete tasks.
- **Acceptance Criteria:**
  1. Every task has: `id`, `title` (required, 1–250 chars), `description` (optional Markdown), `status` (`todo` | `in_progress` | `done`), `priority` (`low` | `medium` | `high` | `urgent`), `due_date` (optional `YYYY-MM-DD`), `scheduled_date` (optional `YYYY-MM-DD`), `estimated_minutes` (optional positive integer), `actual_focus_minutes` (non-negative integer, default `0`), `project_id` (optional), `tags` (array of tag names), `sort_order` (integer), `completed_at`, `created_at`, `updated_at`.
  2. Marking a task `done` records `completed_at` timestamp; reopening sets `status` back to `todo` (or `in_progress`) and clears `completed_at`.
  3. Deleting a task removes its subtasks and task-note join records, and sets `task_id = NULL` on historical `focus_sessions` so focus time analytics remain accurate.

#### FR-3: Subtasks / Checklist Items (`Must`)
Users shall be able to break down a task into ordered checklist subtasks.
- **Acceptance Criteria:**
  1. Users can add, rename, toggle (`completed`), reorder, and delete subtasks within a task detail view.
  2. Task cards/rows display a concise subtask progress indicator (e.g., `2/5`) when subtasks exist.

#### FR-4: Task Views, Filtering & Sorting (`Must`)
Users shall be able to browse tasks across dedicated views and switch between List and Kanban Board layouts.
- **Acceptance Criteria:**
  1. **Today View:** Displays tasks where `scheduled_date = today` OR (`due_date <= today` AND `status != 'done'`), plus tasks completed today.
  2. **Inbox View:** Displays active tasks (`status != 'done'`) with `project_id IS NULL` and `scheduled_date IS NULL`.
  3. **Upcoming View:** Displays tasks with `due_date > today` or `scheduled_date > today`, grouped chronologically.
  4. **All Tasks / Project Views:** Support filtering by `status`, `priority`, `tag`, and `project_id`, and sorting by `sort_order`, `priority`, `due_date`, or `created_at`.
  5. Users can toggle between **List** view and **Kanban Board** view (`Todo`, `In Progress`, `Done` columns) with status updates on drag-and-drop or quick action.

### 3.3 Focus Timer & Time Tracking

#### FR-5: Reload-Safe Focus Timer (`Must`)
Users shall be able to run focus and break timer sessions that persist accurately across browser reloads.
- **Acceptance Criteria:**
  1. Users can start a session with preset durations (`25m` Pomodoro, `50m` Deep Work, `5m` Short Break, `15m` Long Break) or a custom duration (`1`–`180` minutes).
  2. A `focus` session may be linked to a `task_id` (which inherits its `project_id` if not overridden) or run standalone.
  3. Session state (`status`, `started_at`, `paused_at`, `actual_seconds`, `planned_minutes`) is persisted on the backend immediately on `start`, `pause`, `resume`, `complete`, and `cancel`.
  4. Reloading the page or opening the app in another tab queries `GET /api/v1/focus/active` and computes remaining time deterministically without drift.

#### FR-6: Focus Session Accounting & Manual Time Log (`Must`)
Completed focus sessions and manual entries shall update task time tracking accurately.
- **Acceptance Criteria:**
  1. Completing a `focus` session records `ended_at`, finalizes `actual_seconds`, and atomically increments the linked task's `actual_focus_minutes` by `Math.round(actual_seconds / 60)` (minimum `1` minute if >= 30 seconds elapsed) inside a database transaction.
  2. Break sessions (`short_break`, `long_break`) do not increment task `actual_focus_minutes`.
  3. Cancelling a session marks it `cancelled` and does **not** increment task `actual_focus_minutes`.
  4. Users can manually log a completed focus block (`task_id`, `minutes`, optional `notes`, `ended_at`) for offline work.

#### FR-7: Single Active Timer Invariant (`Must`)
Only one focus or break session may be active (`running` or `paused`) at any time.
- **Acceptance Criteria:**
  1. Attempting `POST /api/v1/focus/start` while another session is `running` or `paused` returns `409 Conflict` with the active session ID/details.
  2. The UI prompts the user to complete or cancel the current session before starting a new one.

### 3.4 Markdown Notes & Knowledge Graph

#### FR-8: Markdown Notes & Live Split Preview (`Must`)
Users shall be able to create, edit, pin, archive, and delete Markdown notes with live preview.
- **Acceptance Criteria:**
  1. Notes have `id`, `title` (required, 1–200 chars), `slug`, `content` (Markdown text), `project_id` (optional), `tags`, `pinned` (boolean), `archived` (boolean), `created_at`, `updated_at`.
  2. The note editor supports **Edit**, **Split (Editor + Preview)**, and **Preview** modes, rendering headings, lists, task checklists, fenced code blocks, tables, blockquotes, and links safely (XSS-sanitized).
  3. Edits auto-save after a short debounce (e.g., 500–800ms) with a visible `Saving...` / `Saved` status indicator, plus manual `Ctrl/Cmd+S` save.

#### FR-9: `[[Wiki-Links]]` & Backlinks (`Must`)
Notes shall support `[[Note Title]]` wiki-link syntax and automatic bidirectional backlink discovery.
- **Acceptance Criteria:**
  1. Saving a note parses `[[Target Title]]` references (case-insensitive title match) and updates the `note_links` index table transactionally.
  2. In Preview/Split mode, valid `[[Target Title]]` links render as clickable internal links that navigate to the target note; unresolved `[[Missing Note]]` links render with a distinct visual style and clicking offers one-click creation of a note titled `Missing Note`.
  3. Every note displays a **Backlinks** section listing all notes that reference it via `[[...]]`, along with linked tasks.

#### FR-10: Task-to-Note Linking (`Must`)
Users shall be able to associate tasks with notes bidirectionally.
- **Acceptance Criteria:**
  1. From a task's detail drawer, users can link an existing note or click "New Linked Note" to create a note and immediately attach it.
  2. From a note's metadata panel, users can view and navigate to all linked tasks.

### 3.5 Search, Command Palette & Dashboards

#### FR-11: Instant Full-Text Search (`Must`)
Users shall be able to search across all tasks, notes, and projects instantaneously.
- **Acceptance Criteria:**
  1. Search queries SQLite FTS5 (or indexed full-text search) across task titles/descriptions, note titles/content, and project names.
  2. Results are grouped or badged by entity type (`task`, `note`, `project`) with matched text snippets and keyboard-navigable selection.
  3. Supports filtering by type (`all`, `task`, `note`, `project`) and tag (`#tag`).

#### FR-12: Global Command Palette (`Ctrl/Cmd+K`) (`Must`)
Users shall be able to navigate and execute core actions via a keyboard-driven Command Palette.
- **Acceptance Criteria:**
  1. Pressing `Ctrl+K` (Linux/Windows) or `Cmd+K` (macOS) opens the Command Palette modal from any view (unless suppressed by a browser-reserved context).
  2. Supports arrow-key navigation, `Enter` to execute, and `Esc` to close.
  3. Actions include: navigate to Today / Inbox / Upcoming / Analytics / Notes / Projects, jump to any searched task/note, quick-create task or note, start/pause/complete focus timer, and toggle Light/Dark theme.

#### FR-13: Quick Capture (`Must`)
Users shall be able to capture tasks and notes rapidly with minimal friction.
- **Acceptance Criteria:**
  1. Today view and top bar provide a Quick Capture input (`N` or button) where pressing `Enter` creates a task in Today/Inbox with just a title.
  2. Users can optionally set priority, project, or due date inline without opening a full modal.

#### FR-14: Today Dashboard (`Must`)
Dayframe shall open by default on the **Today** dashboard.
- **Acceptance Criteria:**
  1. Displays today's date, quick summary metrics (tasks remaining/completed today, focus minutes today), an embedded **Focus Timer** widget, **Today's Tasks** (separated into Overdue and Today), Quick Capture bar, and **Recent / Pinned Notes**.
  2. Provides clear empty states with primary calls-to-action when no tasks or notes exist yet.

#### FR-15: Review & Analytics Dashboard (`Should`)
Users shall be able to review their productivity and focus history over time.
- **Acceptance Criteria:**
  1. Supports selectable time ranges (`7d`, `30d`, `all`).
  2. Displays KPIs: Total Focus Time, Completed Tasks, Average Daily Focus, and Current Daily Focus Streak.
  3. Displays visualizations: Daily Focus Minutes & Completed Tasks chart, Focus Time by Project breakdown, and Estimated vs. Actual Focus Time comparison for completed tasks.

### 3.6 Data Portability & Settings

#### FR-16: Data Export (`Must`)
Users shall be able to export their entire workspace locally.
- **Acceptance Criteria:**
  1. **JSON Export:** Downloads a single `.json` file (`dayframe-backup-YYYY-MM-DD.json`) containing `schema_version`, `exported_at`, `projects`, `tasks`, `subtasks`, `tags`, `task_tags`, `notes`, `note_tags`, `note_links`, `task_notes`, `focus_sessions`, and `settings`.
  2. **Markdown Export:** Downloads a `.zip` or bundled Markdown export (or structured JSON/Markdown bundle) of all notes with YAML frontmatter (`title`, `tags`, `project`, `created_at`, `updated_at`).

#### FR-17: Data Import / Restore (`Should`)
Users shall be able to restore or import a Dayframe JSON backup.
- **Acceptance Criteria:**
  1. Validates uploaded JSON against the Dayframe export schema using Zod before mutating the database.
  2. Supports `replace` (clean restore inside a transaction) or `merge` (upsert/skip existing IDs) mode with clear summary counts (`imported`, `skipped`) on completion.
  3. Rejects malformed files with `400`/`422` and descriptive validation errors without corrupting existing data.

#### FR-18: User Preferences & Theme (`Must`)
Users shall be able to customize local preferences.
- **Acceptance Criteria:**
  1. Persists `theme` (`system` | `light` | `dark`), `default_focus_minutes` (default `25`), `default_short_break_minutes` (default `5`), `default_long_break_minutes` (default `15`), `sound_enabled` (boolean), and `week_starts_on` (`monday` | `sunday`).
  2. Theme changes apply immediately without page reload.

---

## 4. Non-Functional Requirements

### 4.1 NFR-1: Performance
- Local API endpoints shall respond in **< 50ms** at p95 for standard CRUD operations on datasets up to 10,000 tasks/notes.
- Full-text search (`GET /api/v1/search`) shall return results in **< 100ms** for up to 10,000 records.
- Frontend initial render shall complete in **< 1s** on localhost; UI interactions (modal open, view switch, typing in Markdown editor) shall remain responsive at 60fps.

### 4.2 NFR-2: Security & Privacy
- Backend server binds to `127.0.0.1` by default (configurable via `HOST` / `PORT` env vars).
- Zero external network requests, telemetry, or analytics beacons.
- All API request bodies, query params, and path params are validated with **Zod** schemas; invalid inputs return structured `400`/`422` errors.
- All SQLite queries use **parameterized statements** (`?` / named bindings); raw string interpolation of user input into SQL is strictly prohibited.
- Markdown preview rendering must sanitize HTML output (e.g., disallow raw `<script>`, `onerror`, `javascript:` URLs) to prevent stored XSS.
- Request body size limits (e.g., 1MB standard, 10MB for JSON import) enforced to prevent accidental memory exhaustion.

### 4.3 NFR-3: Reliability & Data Integrity
- SQLite runs with `PRAGMA journal_mode = WAL;` and `PRAGMA foreign_keys = ON;` enabled on connection startup.
- Schema migrations are versioned, idempotent, and executed automatically on server startup inside transactions.
- Multi-step mutations (completing a focus session + incrementing task minutes, updating a note + rebuilding its `note_links` + updating FTS index, importing backups) execute inside `BEGIN ... COMMIT` transactions.
- Frontend wraps major views in React Error Boundaries with recovery actions so a component error never leaves a blank white screen.

### 4.4 NFR-4: Offline / Local-First
- Application must function 100% offline with zero internet connectivity.
- All fonts, icons, styles, and scripts are bundled locally via Vite/npm; no runtime CDN dependencies.

### 4.5 NFR-5: Accessibility (a11y)
- Text and UI controls meet **WCAG 2.1 AA** contrast ratios (`>= 4.5:1` for normal text, `>= 3:1` for large text/UI components) in both Light and Dark themes.
- All interactive elements are keyboard-accessible (`Tab`, `Enter`, `Space`, `Esc`) with visible focus indicators.
- Icon-only buttons include `aria-label` and tooltips; modals trap focus and restore focus on close; timer completion and toast alerts use `aria-live="polite"`.

### 4.6 NFR-6: Responsiveness & Layout
- **Desktop (`>= 1024px`):** Persistent collapsible left navigation sidebar, main workspace pane, and optional contextual detail/timer drawer.
- **Tablet (`768px–1023px`):** Collapsible overlay sidebar and responsive single/split content pane.
- **Mobile (`< 768px`):** Bottom or drawer navigation, stacked Today/Task/Note views, accessible timer bar.

### 4.7 NFR-7: Maintainability & Testability
- Clean separation between `server/` (backend API + SQLite) and `client/` (React frontend) so both can be developed and tested independently.
- Deterministic automated test suite covering unit tests, API integration tests (against an isolated temp/in-memory SQLite DB), and frontend component/E2E smoke tests.

---

## 5. Data Model & Persistence Requirements

### 5.1 Storage Engine & Location
- **Engine:** SQLite via Node.js `node:sqlite` (`DatabaseSync`).
- **Database Path:** Configurable via `DAYFRAME_DB_PATH` environment variable; defaults to `./data/dayframe.db` (directory created automatically if missing).
- **IDs:** UUID v4 strings (`TEXT PRIMARY KEY`) for all primary entities (`projects`, `tasks`, `subtasks`, `tags`, `focus_sessions`, `notes`) so exports/imports are globally unique.
- **Timestamps:** ISO-8601 UTC strings (`YYYY-MM-DDTHH:mm:ss.sssZ`) for `created_at`, `updated_at`, `started_at`, `paused_at`, `ended_at`, `completed_at`.
- **Calendar Dates:** Local calendar date strings (`YYYY-MM-DD`) for `due_date` and `scheduled_date` to avoid timezone off-by-one shifts.

### 5.2 Core Entities & Relationships

| Table | Key Columns | Relationships / Constraints |
|---|---|---|
| `projects` | `id`, `name`, `description`, `color`, `archived`, `sort_order`, `created_at`, `updated_at` | One-to-many with `tasks`, `notes`, `focus_sessions` |
| `tasks` | `id`, `project_id` (FK -> `projects.id` ON DELETE SET NULL), `title`, `description`, `status`, `priority`, `due_date`, `scheduled_date`, `estimated_minutes`, `actual_focus_minutes`, `sort_order`, `completed_at`, `created_at`, `updated_at` | Belongs to optional `project`; has many `subtasks`, `focus_sessions` |
| `subtasks` | `id`, `task_id` (FK -> `tasks.id` ON DELETE CASCADE), `title`, `completed`, `sort_order`, `created_at` | Belongs to `task` |
| `tags` | `id`, `name` (UNIQUE COLLATE NOCASE), `color`, `created_at` | Many-to-many with `tasks` and `notes` |
| `task_tags` | `task_id` (FK CASCADE), `tag_id` (FK CASCADE), PK `(task_id, tag_id)` | Join table |
| `note_tags` | `note_id` (FK CASCADE), `tag_id` (FK CASCADE), PK `(note_id, tag_id)` | Join table |
| `focus_sessions` | `id`, `task_id` (FK -> `tasks.id` ON DELETE SET NULL), `project_id` (FK -> `projects.id` ON DELETE SET NULL), `mode`, `planned_minutes`, `actual_seconds`, `status`, `started_at`, `paused_at`, `ended_at`, `notes`, `created_at` | Tracks timer lifecycle; indexed on `status` and `started_at` |
| `notes` | `id`, `project_id` (FK -> `projects.id` ON DELETE SET NULL), `title`, `slug`, `content`, `pinned`, `archived`, `created_at`, `updated_at` | Linked to `tasks` via `task_notes` and other `notes` via `note_links` |
| `note_links` | `source_note_id` (FK -> `notes.id` ON DELETE CASCADE), `target_note_id` (FK -> `notes.id` ON DELETE SET NULL), `raw_title`, PK `(source_note_id, raw_title)` | Materialized `[[wiki-link]]` index |
| `task_notes` | `task_id` (FK CASCADE), `note_id` (FK CASCADE), PK `(task_id, note_id)` | Bidirectional task-note association |
| `settings` | `key` (PK), `value` (JSON text), `updated_at` | Key-value preferences store |
| `search_fts` | Virtual FTS5 table (`entity_type`, `entity_id`, `title`, `body`, `tags_text`) | Kept in sync on task/note/project mutations |

---

## 6. API / Interface Contracts & Edge Cases

### 6.1 General API Conventions
- **Base Prefix:** `/api/v1` (plus `/api/health`).
- **Content-Type:** `application/json; charset=utf-8` (except file downloads for Markdown/JSON export).
- **Standard Error Envelope:**
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Human-readable summary",
      "details": {}
    }
  }
  ```
- **HTTP Status Codes:**
  - `200 OK` / `201 Created` for successful reads and creations.
  - `400 Bad Request` / `422 Unprocessable Entity` for malformed JSON or Zod validation failures.
  - `404 Not Found` when a referenced resource ID does not exist.
  - `409 Conflict` for state conflicts (e.g., starting a focus timer while one is already active).
  - `500 Internal Server Error` for unexpected failures (never leaking stack traces in production responses).

### 6.2 Endpoint Surface

| Group | Endpoints | Notes |
|---|---|---|
| **Health** | `GET /api/health` | Returns `{ status: "ok", db: "connected", version, timestamp }` |
| **Projects** | `GET /api/v1/projects`, `POST /api/v1/projects`, `PATCH /api/v1/projects/:id`, `DELETE /api/v1/projects/:id` | Supports `?includeArchived=true` |
| **Tasks** | `GET /api/v1/tasks`, `POST /api/v1/tasks`, `GET /api/v1/tasks/:id`, `PATCH /api/v1/tasks/:id`, `DELETE /api/v1/tasks/:id`, `POST /api/v1/tasks/reorder` | Filters: `view=today\|inbox\|upcoming\|all`, `projectId`, `status`, `priority`, `tag` |
| **Subtasks** | `POST /api/v1/tasks/:id/subtasks`, `PATCH /api/v1/tasks/:id/subtasks/:subtaskId`, `DELETE /api/v1/tasks/:id/subtasks/:subtaskId` | Ordered checklist management |
| **Task-Note Links** | `POST /api/v1/tasks/:id/notes/:noteId`, `DELETE /api/v1/tasks/:id/notes/:noteId` | Attach/detach notes to tasks |
| **Focus Timer** | `GET /api/v1/focus/active`, `GET /api/v1/focus/sessions`, `POST /api/v1/focus/start`, `POST /api/v1/focus/:id/pause`, `POST /api/v1/focus/:id/resume`, `POST /api/v1/focus/:id/complete`, `POST /api/v1/focus/:id/cancel`, `POST /api/v1/focus/manual` | Server computes authoritative elapsed seconds on state transitions |
| **Notes** | `GET /api/v1/notes`, `POST /api/v1/notes`, `GET /api/v1/notes/:id`, `PATCH /api/v1/notes/:id`, `DELETE /api/v1/notes/:id` | `GET /:id` returns note + `backlinks` + `outgoing_links` + `linked_tasks` |
| **Search** | `GET /api/v1/search?q=...&type=all\|task\|note\|project` | Empty `q` returns `400` or empty `results: []` cleanly |
| **Analytics** | `GET /api/v1/analytics?range=7d\|30d\|all` | Aggregated focus minutes, completed tasks, project breakdown, streak |
| **Settings** | `GET /api/v1/settings`, `PATCH /api/v1/settings` | Partial update of known preference keys |
| **Export / Import** | `GET /api/v1/export/json`, `GET /api/v1/export/markdown`, `POST /api/v1/import/json` | Backup and restore |

### 6.3 Critical Edge Cases & Required Handling
1. **Browser Reload / Sleep During Active Timer:**
   - When `status === 'running'`, elapsed time = `actual_seconds + floor((now - started_at_or_last_resumed_at) / 1000)`.
   - On `complete`, if elapsed exceeds `planned_minutes * 60` (e.g., laptop slept), cap or record actual elapsed transparently—never produce negative remaining time in UI (clamp display at `00:00` and highlight overtime/ready-to-complete).
2. **Duplicate State Transitions on Timer:**
   - Calling `pause` on an already `paused` session or `complete` on an already `completed` session returns `409 Conflict` with a clear message, preventing double-counting `actual_focus_minutes`.
3. **Wiki-Link Resolution & Note Renaming:**
   - If Note A contains `[[Design Notes]]` and Note B is renamed from `Temp` to `Design Notes`, `note_links` with `raw_title = 'Design Notes'` (case-insensitive) should resolve to Note B's `id`.
   - Self-links (`[[Same Note]]` inside itself) should be ignored in the Backlinks panel to avoid noisy self-references.
4. **Deleting a Linked Task or Project:**
   - Historical `focus_sessions` must **not** be deleted when a task or project is deleted (`ON DELETE SET NULL`), preserving the user's historical focus analytics.
5. **Timezone / Date Boundaries:**
   - `due_date` and `scheduled_date` are stored as `YYYY-MM-DD` strings; the client passes its local `today` date (`YYYY-MM-DD`) when querying Today/Upcoming views so midnight boundaries match the user's local clock.
6. **Empty / Whitespace Inputs:**
   - Task titles, project names, and note titles are trimmed; whitespace-only values are rejected with `422`.
7. **Concurrent Note Auto-Save:**
   - Client debounces note saves and cancels/sequences in-flight requests so an older slower request cannot overwrite newer content.
