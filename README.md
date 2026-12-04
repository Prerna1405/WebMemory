# WebMemory

> **"Your internet history should become your personal knowledge map."**

WebMemory is a full-stack personal internet memory and visual knowledge graph platform. Save websites, articles, docs, videos, and research papers—then organize, annotate, connect, search (SQLite FTS5), analyze, and rediscover everything with **zero paid APIs or external AI subscriptions**.

---

## Key Features

- **Visual Memory Map (`React Flow`)** — Interactive knowledge graph with distinct node styles per resource type, cluster-aware radial layout, automatic edges (shared tags, collections, domains, categories), manual relationship creation, focus mode, neighbor highlighting, search, and filters.
- **Instant Local Search (`SQLite FTS5`)** — Global `Ctrl+K` command palette searching titles, URLs, domains, descriptions, tags, collections, and Markdown notes with BM25 ranking and recent search history.
- **Safe Save & Metadata Extraction** — Manual save modal with URL normalization, duplicate prevention, and SSRF-guarded metadata fetching (blocks localhost, private IPs, link-local/cloud metadata endpoints, and non-HTTP schemes on every redirect hop).
- **Collections, Tags & Markdown Notes** — Color-coded collections with custom icons, resource-linked and standalone Markdown notes with live preview, highlights, key points, and note-to-note links.
- **Rule-Based Rediscover** — Random saved resource spotlight, forgotten/unvisited saves, high-value research items, old notes, and related resource clusters using transparent local rules.
- **Real Analytics (`Recharts`) & Activity Timeline** — Weekly/monthly saving trends, 14-day learning activity, top domains, most-used tags, category/collection distributions, and filterable activity timeline powered by live database records.
- **Import & Export** — Import browser bookmarks (HTML) or CSV with duplicate warnings; export CSV, Markdown notes, or complete JSON backup.
- **Chrome Extension (Manifest V3)** — Capture any active tab's URL, title, favicon, description, collection, tags, and quick notes directly to the backend, plus right-click context menu saving.
- **Security Hardening** — bcrypt password hashing, JWT authentication, strict per-user data isolation, Zod validation, Helmet security headers, rate limiting, CORS origin controls, and XSS-safe Markdown rendering.

---

## Project Structure

```text
WEBMEMORY/
├── backend/              # Express + TypeScript + Prisma + SQLite FTS5 REST API
│   ├── prisma/
│   │   ├── schema.prisma # User, Resource, Collection, Tag, ResourceTag, Note, NoteLink, ResourceRelationship, Activity, SearchHistory
│   │   └── seed.ts       # Realistic development seed dataset
│   └── src/
│       ├── config/       # Environment configuration
│       ├── lib/          # Prisma, FTS5, JWT, SSRF-safe URL/metadata, Activity logger, Errors
│       ├── middleware/   # Auth, Zod validation, Rate limiting
│       ├── routes/       # All REST endpoints
│       ├── scripts/      # FTS5 initialization script
│       └── __tests__/    # Automated API & security integration tests
├── frontend/             # React 18 + TypeScript + Vite + Tailwind + Framer Motion + React Flow + Recharts
│   └── src/
│       ├── components/   # Layout, UI, Resources, Collections, Graph, Search, Branding
│       ├── lib/          # API client, Auth context, Constants, Helpers
│       ├── pages/        # All 16 application pages
│       └── types/        # Shared TypeScript interfaces
├── extension/            # Chrome Manifest V3 browser extension
│   ├── manifest.json
│   ├── popup.html / .css / .js
│   ├── background.js
│   ├── icons/            # 16, 32, 48, 128 PNG icons
│   └── README.md
├── API.md                # Full REST API documentation
└── .env.example
```

---

## Quick Start

### 1. Prerequisites

- **Node.js** 18+ (tested with Node 20)
- **npm** 9+

### 2. Install Dependencies

```bash
npm run install:all
```

### 3. Configure Environment

Copy `.env.example` to `backend/.env` and update `JWT_SECRET` for production:

```bash
# Windows PowerShell
Copy-Item backend\.env.example backend\.env

# macOS / Linux
cp backend/.env.example backend/.env
```

### 4. Set Up Database, FTS5 Index & Seed Data

```bash
npm run db:setup
```

This generates the Prisma client, pushes the schema to SQLite (`backend/prisma/dev.db`), creates the FTS5 virtual search tables, and seeds a realistic demo dataset.

**Demo Account:**
- Email: `demo@webmemory.app`
- Password: `WebMemory123!`

### 5. Run Backend & Frontend

Open two terminals:

```bash
# Terminal 1 — Backend API (http://localhost:4000)
npm run dev:backend

# Terminal 2 — Frontend App (http://localhost:5173)
npm run dev:frontend
```

Open **http://localhost:5173** in your browser.

---

## Installing the Chrome Extension

1. Ensure the backend is running at `http://localhost:4000`.
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `extension/` folder.
5. Click the **WebMemory** toolbar icon and sign in (or paste your token from **Settings → Chrome Browser Extension Pairing**).

See [extension/README.md](extension/README.md) for full details.

---

## Running Tests & Production Builds

```bash
# Backend integration & security tests (auth, user isolation, SSRF, FTS5, graph, import/export)
npm test

# TypeScript checks for both backend and frontend
npm run typecheck

# Production builds for both backend and frontend
npm run build
```

---

## All 16 Application Pages

1. Landing Page (`/`)
2. Registration (`/register`)
3. Login (`/login`)
4. Dashboard (`/dashboard`)
5. All Resources (`/resources`)
6. Visual Memory Map (`/map`)
7. Collections (`/collections`)
8. Collection Details (`/collections/:id`)
9. Resource Details (`/resources/:id`)
10. Notes (`/notes`)
11. Rediscover (`/rediscover`)
12. Analytics (`/analytics`)
13. Activity Timeline (`/timeline`)
14. Import & Export (`/import-export`)
15. Profile & Settings (`/settings`)
16. 404 Page (`*`)

---

## API Documentation

Full endpoint reference is available in [API.md](API.md).
