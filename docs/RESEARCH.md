# Project Research & Stack Evaluation

## 1. Local Environment Audit

Inspected `/home/munsif-ali/Antigravity_space/playground` on Linux:

| Tool / Runtime | Status | Version / Location | Notes |
|---|---|---|---|
| **Workspace** | Empty | `/home/munsif-ali/Antigravity_space/playground` | Clean slate, ready for project scaffolding |
| **Node.js** | Installed | `v22.23.5` | Modern LTS with built-in `node:sqlite` (`DatabaseSync`), native `fetch`, and `node --test` |
| **npm / npx** | Installed | `10.9.9` | Standard Node package manager available globally |
| **Python** | Installed | `3.14.4` (`venv` available; `pip3` not in PATH) | Very recent Python 3.14; some C-extension PyPI packages may lack prebuilt wheels |
| **uv** | Installed | `/home/munsif-ali/.local/bin/uv` | Fast Python package/env manager available if needed |
| **Git** | Installed | `2.53.0` | Ready for version control |
| **CLI Utilities** | Installed | `jq`, `curl`, `docker` | Useful for API smoke tests and optional containerization |

### Environment Takeaway
- **Node.js `v22.23.5` + npm `10.9.9`** is the lowest-friction, highest-reliability runtime on this machine. Using TypeScript + Node.js (`v22.23.5`) for the backend and React + Vite + TypeScript for the frontend keeps the entire project in a single language/toolchain (`npm` workspaces or root scripts), avoids Python 3.14 native wheel compatibility risks, and avoids requiring system-level `pip3` or native C++ build toolchains if we use Node 22's built-in `node:sqlite` (or pure-JS/zero-native-compile storage).

---

## 2. Candidate Application Ideas

All four candidates are designed to run **100% locally**, require **zero paid external API keys**, and deliver **everyday practical utility**.

### Option A: `dayframe` — Local-First Daily Execution, Focus & Knowledge Workbench
- **Category:** Local-first productivity & personal knowledge
- **Concept:** A unified local workspace combining:
  1. **Task & Project Management** (Inbox, Today, Upcoming, Backlog, Kanban/list views, priorities, tags, subtasks).
  2. **Time-Blocked Focus Timer (Pomodoro / Deep Work)** linked directly to tasks, recording actual focus minutes per task/project.
  3. **Linked Markdown Notes** with live preview, `[[wiki-link]]` backlinks, tags, and instant full-text search.
  4. **Daily Review & Analytics** (focus time trends, completed tasks, habit/streak consistency, and JSON/Markdown export).
- **Pros:** High daily utility for developers and knowledge workers; rich yet clean domain model; keyboard-first UX (`Cmd/Ctrl+K` command palette); zero external dependencies; clear separation of backend API, SQLite persistence, and frontend UI.
- **Cons:** Must stay focused on core workflows so it doesn't bloat into an over-complicated Notion clone.

### Option B: `hooklab` — Local API, Webhook Catcher & Mock Endpoint Workbench
- **Category:** Developer tool
- **Concept:** A local HTTP request runner, live webhook/callback inspector (captures incoming HTTP requests on local routes with headers/body/timestamp), and configurable mock endpoint server with request diffing and collection export.
- **Pros:** Solves a real pain point when testing webhooks and local services without cloud accounts (Postman/RequestBin alternatives).
- **Cons:** Narrower audience (backend/API developers only); used intermittently during integration work rather than continuously every day.

### Option C: `ledgerbox` — Local-First Personal Finance & Subscription Tracker
- **Category:** Personal ops / finance dashboard
- **Concept:** Private on-disk expense/income ledger with CSV bank-statement import, rule-based auto-categorization, recurring subscription detection, monthly budget envelopes, and cashflow charts.
- **Pros:** Strong privacy value proposition (sensitive financial data never leaves the machine); clear tabular + chart UI.
- **Cons:** Bank CSV formats vary wildly across institutions, creating brittle import edge cases; typically used weekly/monthly rather than daily.

### Option D: `localflow` — Local Script & Cron Workflow Studio
- **Category:** Workflow automation
- **Concept:** Visual local job runner and scheduler for shell scripts and HTTP health checks, with live log streaming, cron scheduling, retry policies, and execution history.
- **Pros:** Replaces heavyweight tools like n8n or ad-hoc crontabs for local developer automation.
- **Cons:** Executing arbitrary shell commands from a web backend introduces significant security/sandboxing concerns and OS-specific process-management edge cases.

---

## 3. Evaluation Matrix

| Criterion (1–5) | Option A: `dayframe` | Option B: `hooklab` | Option C: `ledgerbox` | Option D: `localflow` |
|---|:---:|:---:|:---:|:---:|
| **Everyday Utility** | 5 | 4 | 4 | 3 |
| **Target Audience Breadth** | 5 | 3 | 5 | 3 |
| **100% Local / Zero External APIs** | 5 | 5 | 5 | 5 |
| **Reliability & Low Fragility** | 5 | 4 | 4 | 3 |
| **UI/UX Depth & Polish Potential** | 5 | 4 | 4 | 4 |
| **Clean Parallel Architecture** | 5 | 4 | 4 | 4 |
| **Total** | **30 / 30** | **24 / 30** | **26 / 30** | **22 / 30** |

---

## 4. Final Selection & Recommendation

### Selected Application: **`dayframe`**
**Proposed Project Folder Slug:** `dayframe`

### Justification
`dayframe` scores highest across everyday utility, reliability, and architectural clarity. Unlike tools that fragment tasks, focus timers, and project notes across three separate apps (e.g., Todoist + Toggl + Obsidian), `dayframe` connects them in one fast, keyboard-driven, local-first workspace:
- **Every focus session is tied to real work** (a task or project), producing accurate time-spent metrics automatically.
- **Every task can link to rich Markdown notes**, and notes support `[[wiki-links]]` and full-text search.
- **Zero cloud lock-in or paid APIs:** All data lives in a local SQLite database on disk with one-click JSON/Markdown export/backup.

### Target Users
- **Software engineers & technical builders** who want a fast, keyboard-centric daily planner, deep-work timer, and Markdown scratchpad running locally.
- **Researchers, students, and solo makers** who prefer owning their tasks, notes, and focus history in a private local database rather than a subscription SaaS.

### Core Value Proposition
> *"Plan your day, execute in distraction-free focus blocks, capture linked Markdown notes, and review your real output—100% locally, with zero accounts, zero subscriptions, and instant speed."*

### Recommended Tech Stack
- **Language:** TypeScript (end-to-end type safety across backend and frontend)
- **Backend:** Node.js (`v22.23.5`) + **Fastify** or **Express** + **Zod** (request validation)
- **Database:** **SQLite** via Node.js built-in `node:sqlite` (`DatabaseSync`) — zero native C++ compilation required, ACID-compliant, single-file local persistence, FTS5 full-text search support
- **Frontend:** **React 18 + Vite + TypeScript** + **Tailwind CSS** (clean design tokens, dark/light mode, responsive layout) + **Lucide Icons**
- **Testing:**
  - Backend unit & API integration tests: **Vitest** (or `node --test`) + Supertest / Fastify `inject`
  - Frontend component tests: **Vitest + React Testing Library**
  - End-to-end verification: API + browser/Playwright or full-stack smoke tests

### Key Capabilities to Specify in SRS
1. **Tasks & Projects:** Create/edit/archive projects; manage tasks with status (`todo`, `in_progress`, `done`), priority (`low`, `medium`, `high`, `urgent`), due dates, tags, and estimated vs. actual focus minutes.
2. **Focus Timer (Pomodoro / Custom):** Start/pause/complete/cancel focus sessions linked to a task (or standalone); persists session history accurately even across page reloads.
3. **Markdown Notes & Knowledge Graph:** Create/edit Markdown notes with live split preview, `[[note-title]]` backlink detection, task-to-note linking, and instant search.
4. **Today Dashboard & Analytics:** Unified "Today" view (due/scheduled tasks, active focus timer, quick capture) plus daily/weekly focus-time & completion analytics.
5. **Keyboard-First UX & Data Portability:** Global `Ctrl/Cmd+K` command palette, keyboard shortcuts, and full JSON/Markdown export.
