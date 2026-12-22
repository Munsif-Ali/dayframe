# Design Review — Dayframe (v1.0)

**Reviewed Document:** [docs/DESIGN.md](./DESIGN.md) (v2.0)  
**Source of Truth:** [docs/SRS.md](./SRS.md) (v1.0)  
**Reviewer:** `@critic`  
**Status:** **APPROVED (v2.0)** — All 2 Critical, 6 Major, and 4 Minor findings resolved.

---

## 1. Requirements Traceability Summary

| Requirement | Coverage in `DESIGN.md` | Notes / Gaps |
|---|---|---|
| **FR-1** Project Management | Covered | Minor: specify UI entry point for viewing/unarchiving archived projects. |
| **FR-2** Task CRUD & Lifecycle | Covered | Complete. |
| **FR-3** Subtasks | Covered | Complete. |
| **FR-4** Views, Filtering & Sorting | **Partial** | Missing `/tasks` (All Tasks) route; `today` timezone param ambiguous; `sort=priority` / `due_date` NULL ordering unspecified. |
| **FR-5** Reload-Safe Focus Timer | Covered | Complete. |
| **FR-6** Focus Accounting & Manual Log | **Defect** | `focus_sessions.planned_minutes` `CHECK (1..180)` conflicts with `POST /api/v1/focus/manual` (`1..600` min). |
| **FR-7** Single Active Timer Invariant | Covered | Note: `POST /api/v1/focus/start` must catch `SQLITE_CONSTRAINT_UNIQUE` and return `409`. |
| **FR-8** Markdown Notes & Live Preview | Covered | Clarify `react-markdown` + `remark-gfm` without `rehype-raw` (or with `rehype-sanitize`) and flush-on-unmount for auto-save. |
| **FR-9** `[[Wiki-Links]]` & Backlinks | Covered | Clarify ignoring empty/whitespace `[[ ]]` targets and self-link edge case on rename. |
| **FR-10** Task-to-Note Linking | Covered | Complete. |
| **FR-11** Instant Full-Text Search | **Partial** | Unclear how `tag` filter works when `q` is empty, and whether archived notes/projects are excluded. |
| **FR-12** Global Command Palette | Covered | Complete. |
| **FR-13** Quick Capture | Covered | Complete. |
| **FR-14** Today Dashboard | Covered | Complete. |
| **FR-15** Review & Analytics | **Partial** | Timezone bucketing for `daily_series`, streak definition, and `avg_daily_focus_minutes` denominator need specification. |
| **FR-16** Data Export (JSON & Markdown) | **Partial** | `.zip` generation library not specified (Node has no built-in zip writer); duplicate note `<slug>.md` collision in ZIP. |
| **FR-17** Data Import / Restore | **Defect** | `merge` mode lacks handling for `tags.name` (`UNIQUE COLLATE NOCASE`), active timer `idx_focus_single_active`, FK ordering, and post-import FTS5/`note_links` rebuild. |
| **FR-18** User Preferences & Theme | Covered | Complete. |
| **NFR-1..7** | Covered | Clarify root `package.json` ownership and chart implementation (zero-dep SVG vs library). |

---

## 2. Critical Issues (Must Fix Before Implementation)

### C-1: `focus_sessions.planned_minutes` CHECK Constraint Breaks `POST /api/v1/focus/manual`
- **Location:** `DESIGN.md` §2.3 (`focus_sessions` table, line 358) & §3.2 (`POST /api/v1/focus/manual`, lines 529–531).
- **Issue:** `focus_sessions` enforces `CHECK(planned_minutes BETWEEN 1 AND 180)`. However, `POST /api/v1/focus/manual` accepts `minutes: number (1..600)` and inserts a `completed` row into `focus_sessions`. If `planned_minutes` is set to `minutes` for any manual entry > 180 minutes, SQLite will throw a `CHECK` constraint error (`500`).
- **Concrete Fix:**
  1. Widen `CHECK(planned_minutes BETWEEN 1 AND 600)` (or `CHECK(planned_minutes >= 1)`) on `focus_sessions`, while keeping `1..180` validation in the Zod schema for `POST /api/v1/focus/start` (matching FR-5).
  2. Document that `POST /api/v1/focus/manual` sets `planned_minutes = minutes`, `actual_seconds = minutes * 60`, `started_at = ended_at - minutes`, `status = 'completed'`, and inherits `task.project_id` if `task_id` is provided and `project_id` is omitted.

### C-2: `POST /api/v1/import/json` Data Integrity & Constraint Failures
- **Location:** `DESIGN.md` §3.2 (`POST /api/v1/import/json`, lines 569–572).
- **Issue:** Importing a JSON backup in `replace` or `merge` mode will fail or leave stale derived data under several realistic conditions:
  1. **Tag Name Collisions (`merge` mode):** `tags.name` has `UNIQUE COLLATE NOCASE`. If an imported tag has a different `id` (UUID) than an existing tag with the same name, inserting it will fail with `SQLITE_CONSTRAINT_UNIQUE`.
  2. **Single Active Timer Conflict (`merge` mode):** If the backup contains a `focus_session` with `status IN ('running', 'paused')` and the local DB already has an active session, `idx_focus_single_active` will throw `SQLITE_CONSTRAINT_UNIQUE`.
  3. **FK Insertion Order:** With `PRAGMA foreign_keys = ON`, tables must be inserted in dependency order (`projects` → `tasks` → `subtasks` → `notes` → `tags` → join tables → `focus_sessions` → `settings`), and `replace` mode must delete in reverse dependency order.
  4. **Stale Derived Indexes:** `search_fts` and `note_links` must be rebuilt/re-synced inside the import transaction.
- **Concrete Fix:**
  - Specify the exact import algorithm in §3.2:
    1. In `merge` mode, match `tags` by `name COLLATE NOCASE` and maintain an `importedTagId -> resolvedTagId` map for `task_tags` and `note_tags`.
    2. Normalize any imported `focus_sessions` with `status IN ('running', 'paused')` to `'cancelled'` (or `'paused'` only in `replace` mode if none active) so `idx_focus_single_active` is never violated.
    3. Define explicit table delete/insert order for `replace` mode.
    4. Rebuild `note_links` and `search_fts` at the end of the transaction.

---

## 3. Major Issues (Should Fix)

### M-1: Ambiguous Timezone Contract on `GET /api/v1/tasks` (`view=today`) and `GET /api/v1/analytics`
- **Location:** `DESIGN.md` §3.2 (`GET /api/v1/tasks`, line 468; `GET /api/v1/analytics`, line 549).
- **Issue:** Line 468 mentions *"client passes `today` and `tzOffsetMinutes` or backend accepts `todayStartUtc`/`todayEndUtc` optional params"*, but neither parameter is listed in the query param contract. Similarly, `GET /api/v1/analytics` buckets `focus_sessions.ended_at` and `tasks.completed_at` (stored in UTC) into local `daily_series` dates without specifying how the client's timezone offset is passed. Parallel frontend/backend devs could implement incompatible parameters.
- **Concrete Fix:** Pick one canonical mechanism and add it to the query param contract for both `GET /api/v1/tasks` and `GET /api/v1/analytics`: e.g., `tzOffsetMinutes?: number` (integer, `-840..840`, matching JS `new Date().getTimezoneOffset()`, defaulting to `0`), and compute local date bounds in SQL/service from `today` + `tzOffsetMinutes`.

### M-2: Missing `/tasks` (All Tasks) Route & Project Archive UI Entry Point
- **Location:** `DESIGN.md` §4.1 (lines 580–588).
- **Issue:** SRS FR-4 AC 4 specifies **All Tasks / Project Views** with status, priority, tag, and project filters. Section 4.1 defines `/today`, `/inbox`, `/upcoming`, and `/projects/:projectId`, but has no `/tasks` route for All Tasks. Additionally, FR-1 AC 3 requires unarchiving projects, but no UI location is specified for viewing archived projects.
- **Concrete Fix:**
  - Add `/tasks` → `AllTasksPage` (or unified `TasksPage`) to §4.1 and Sidebar navigation.
  - Specify that `Sidebar.tsx` includes a collapsible `"Archived Projects"` section (or `SettingsPage.tsx` includes an `"Archived Projects"` management list) with an `"Unarchive"` action.

### M-3: Task Sorting Semantics (`sort=priority` and `due_date` NULLs)
- **Location:** `DESIGN.md` §3.2 (`GET /api/v1/tasks`, line 466).
- **Issue:** `priority` is stored as text (`'low' | 'medium' | 'high' | 'urgent'`). Naive `ORDER BY priority` sorts alphabetically (`high`, `low`, `medium`, `urgent`). Naive `ORDER BY due_date ASC` in SQLite places `NULL` due dates *first* instead of last.
- **Concrete Fix:** Explicitly specify in §3.2:
  - `sort=priority`: `CASE priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC, sort_order ASC`
  - `sort=due_date`: `due_date IS NULL ASC, due_date ASC, sort_order ASC`

### M-4: Search (`GET /api/v1/search`) Behavior with `tag` Filter, Empty `q`, and Archived Items
- **Location:** `DESIGN.md` §3.2 (lines 546–548) & §2.4 (lines 398–402).
- **Issue:**
  1. `GET /api/v1/search` supports `tag=...`, but it is unspecified whether `tag` filters via `tags_text` or exact SQL tag joins, and what happens when `q` is empty while `tag` is provided (FTS5 `MATCH` fails on empty strings).
  2. Unclear whether archived notes (`notes.archived = 1`) or archived projects (`projects.archived = 1`) are excluded from search results by default.
- **Concrete Fix:** Specify that:
  - When `q` is non-empty, query `search_fts` joined with entity tables (to hydrate `tags`, `project_id`, `updated_at` and filter `archived = 0`).
  - When `q` is empty and `tag` is provided, query `tasks` and `notes` directly by exact tag match (`tags.name = ? COLLATE NOCASE`).
  - Exclude archived notes/projects from default search results.

### M-5: Markdown ZIP Export Dependency & Duplicate Slug Collision
- **Location:** `DESIGN.md` §3.2 (`GET /api/v1/export/markdown`, line 568).
- **Issue:**
  1. Node.js `v22` has no built-in `.zip` archive creator (`node:zlib` only handles gzip/deflate). No zip package is specified in the stack, risking ad-hoc or broken zip generation.
  2. Notes do not have unique titles or unique slugs; exporting `<slug>.md` will overwrite files in the ZIP if two notes share a slug.
- **Concrete Fix:**
  - Specify `jszip` (or `fflate`, pure JS, zero native bindings) in `server/package.json`.
  - In `backup.service.ts` / `slug.ts`, track used filenames per export and disambiguate collisions (e.g., `<slug>-2.md` or `<slug>-<id8>.md`).

### M-6: Analytics Metrics Definitions (`current_streak_days`, `avg_daily_focus_minutes`)
- **Location:** `DESIGN.md` §3.2 (`GET /api/v1/analytics`, lines 549–564).
- **Issue:** `current_streak_days` and `avg_daily_focus_minutes` lack exact definitions, which will cause discrepancies between implementation and tests:
  - Does `current_streak_days` count days with `>= 1` focus minute? If today has 0 focus minutes so far, does the streak still count consecutive days ending yesterday?
  - Is `avg_daily_focus_minutes` divided by the range window (`7` / `30` / days since first session) or only active days?
- **Concrete Fix:** Define both explicitly in §3.2 (e.g., streak = consecutive local days with `>= 1` focus minute ending today, or ending yesterday if today is 0; `avg_daily_focus_minutes` = `Math.round(total_focus_minutes / window_days)` where `window_days` is `7`, `30`, or `max(1, days_since_first_session)` for `all`).

---

## 4. Minor Issues & Polish

### m-1: Explicit Markdown Sanitization & Charting Choices
- **Location:** `DESIGN.md` §1.1 & §4.3.
- **Issue:** `react-markdown` is safe by default only if `rehype-raw` is omitted (or paired with `rehype-sanitize`). Also, `FocusTrendChart.tsx` and `ProjectBreakdownChart.tsx` do not state whether they use custom SVG or a library.
- **Concrete Fix:** Explicitly state: use `react-markdown` + `remark-gfm` **without** `rehype-raw` (blocking raw HTML & `javascript:` URLs), and build `FocusTrendChart` / `ProjectBreakdownChart` as lightweight, zero-dependency responsive SVG components styled with Tailwind/CSS tokens.

### m-2: Wiki-Link Empty Target & Rename Self-Link Guard
- **Location:** `DESIGN.md` §2.4 (lines 403–408).
- **Issue:** `[[ | alias]]` or `[[]]` could produce an empty `raw_title` if not filtered after `.trim()`. Also, if Note A contains `[[Target]]` and Note A is later renamed to `Target`, its own `note_links` row should be removed/ignored as a self-link.
- **Concrete Fix:** Filter out empty trimmed `raw_title`s in `wikilink.ts` and ensure step 1 of `notes.service.ts` excludes `raw_title = newTitle COLLATE NOCASE`.

### m-3: Note Auto-Save Flush on Navigation / Unmount
- **Location:** `DESIGN.md` §4.2 / `useDebouncedSave.ts`.
- **Issue:** Debounced auto-save (500–800ms) can lose the last keystrokes if the user switches notes or closes the editor before the timer fires.
- **Concrete Fix:** Document that `useDebouncedSave.ts` flushes pending dirty edits immediately on note change/unmount and sequences/aborts stale in-flight `PATCH` requests.

### m-4: Root `package.json` Ownership & Keyboard Kanban Accessibility
- **Location:** `DESIGN.md` §1.3 (line 62) & §4.3.
- **Issue:** Root `package.json` and `.gitignore` are outside `server/` and `client/` without an explicit owner. Also, `TaskKanbanView.tsx` should explicitly provide keyboard-accessible status move actions (not just pointer drag-and-drop) per NFR-5 and FR-4 AC 5.
- **Concrete Fix:** Assign root `package.json` / `.gitignore` setup to the coordinator (or a single designated setup step before parallel dev), and note keyboard status quick-actions on Kanban cards.

---

## 5. v2.0 Re-Verification & Sign-Off

Verified against [docs/DESIGN.md](./DESIGN.md) v2.0:
- **C-1 (`planned_minutes` CHECK vs `/focus/manual`):** Resolved — `focus_sessions.planned_minutes` widened to `1..600` while `/focus/start` keeps `1..180`; `/focus/manual` timestamp and `project_id` inheritance specified.
- **C-2 (`POST /api/v1/import/json` integrity):** Resolved — reverse-FK delete order, `merge` tag name collision remapping, active-timer normalization, FK insert order, and transactional `note_links` + `search_fts` rebuilds are all specified.
- **M-1..M-6 (Timezone contract, `/tasks` & archive UI, sort semantics, search tag/archived rules, `jszip` + slug disambiguation, analytics formulas):** All resolved.
- **m-1..m-4 (Markdown sanitization, SVG charts, empty/self wiki-link guards, `useDebouncedSave` flush, root ownership, keyboard Kanban actions):** All resolved.

**Sign-Off:** Approved for parallel backend (`server/`) and frontend (`client/`) implementation.
