# Dayframe

**Local-First Daily Execution, Focus Timer & Linked Markdown Knowledge Workbench**

Dayframe connects task management, deep-work focus blocks, linked Markdown notes, and daily analytics in one fast, keyboard-driven, 100% local application—with zero accounts, zero subscriptions, and single-file SQLite persistence.

---

## Features

- **Tasks & Projects:** Organize work across **Today**, **Inbox**, **Upcoming**, **All Tasks**, and **Projects** with List & Kanban views, priorities (`low`, `medium`, `high`, `urgent`), subtasks, tags, due/scheduled dates, and estimated vs. actual focus minutes.
- **Focus Timer (Pomodoro / Deep Work):** Start, pause, resume, complete, or cancel focus sessions linked directly to tasks, with single-active-timer conflict protection (`409` modal) and manual time logging.
- **Linked Markdown Notes:** Edit/Split/Preview Markdown editor with XSS-safe rendering, `[[wiki-link]]` navigation, automatic backlinks panel, pinned notes, and task-note linking.
- **Instant Full-Text Search:** SQLite FTS5 search across tasks, notes, and projects, plus tag filtering.
- **Analytics & Daily Review:** KPI cards, focus trend charts, project time breakdown, and streak metrics.
- **Data Ownership & Portability:** Full JSON export/import (merge or replace mode) and Markdown ZIP export (`jszip`).
- **Keyboard-First UX:** Global `Cmd/Ctrl+K` Command Palette, `N` for quick capture, and Light / Dark / System theme support.
- **First-Run Demo Data:** Automatically seeds sample projects, tasks, focus sessions, and linked notes when starting with an empty database.

---

## Tech Stack

- **Runtime:** Node.js `>=22.13.0` (built-in `node:sqlite` `DatabaseSync` with WAL mode & FTS5)
- **Backend:** TypeScript, Fastify 5, Zod, JSZip, `@fastify/static`
- **Frontend:** React 18, Vite 6, TypeScript, Tailwind CSS, TanStack Query, React Router, Lucide Icons
- **Testing:** Vitest, Supertest/Fastify `inject`, React Testing Library

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Build server and client
npm run build

# 3. Start production server (serves API + built SPA on http://127.0.0.1:3001)
npm start
```

### Development Mode

```bash
# Runs Fastify API (127.0.0.1:3001) + Vite dev server with /api proxy
npm run dev
```

### Run Tests

```bash
npm test
```

---

## Software Development Life Cycle (SDLC) Documentation

- [docs/RESEARCH.md](docs/RESEARCH.md) — Environment audit, candidate evaluation, and stack selection
- [docs/SRS.md](docs/SRS.md) — Software Requirements Specification (functional & non-functional requirements)
- [docs/DESIGN.md](docs/DESIGN.md) — System architecture, SQLite schema, API contracts, and UI/UX design system (v2)
- [docs/DESIGN_REVIEW.md](docs/DESIGN_REVIEW.md) — Critical design analysis and sign-off

---

## Deploy an Online Demo

- **GitHub Pages (Zero-Backend Browser Demo):**
  This repo includes [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml), which builds the frontend with `VITE_DEMO_MODE=true` (a `localStorage`-backed in-browser engine pre-seeded with demo projects, tasks, focus sessions, and linked notes).
  1. Push the repo to GitHub on `main`.
  2. In your GitHub repo, go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
  3. Your interactive demo will automatically build and publish to `https://<username>.github.io/<repo>/`.

- **Render (Full-Stack with SQLite):** Push this repo to GitHub, go to **Render Dashboard → New → Blueprint**, and select your `dayframe` repo. Render will build the `Dockerfile`, run the health check at `/api/v1/health`, and publish a live public URL.
- **Docker (Any Host / Fly.io / Railway):**
  ```bash
  docker build -t dayframe .
  docker run -p 3001:3001 dayframe
  ```

---

## Project Structure

```text
dayframe/
├── docs/       # SDLC artifacts (Research, SRS, Design v2, Design Review)
├── server/     # Fastify + node:sqlite API, migrations, services, Vitest suite
└── client/     # React + Vite + Tailwind CSS SPA and component tests
```
