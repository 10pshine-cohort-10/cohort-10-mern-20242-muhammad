# Notes Management Application (Inkwell)

A production-grade, full-stack **Notes Management Web Application** built with **React 18 (Vite 6)**, **Tailwind CSS**, and **TipTap Rich Text Editor** on the frontend, and **Node.js + Express.js** with **MySQL (`mysql2/promise`)** on the backend.

Designed with strict modular architecture (`routes -> controllers -> services -> models`), stateless `HttpOnly` JWT cookie authentication, two-layer XSS protection (`DOMPurify` on the client and `sanitize-html` on the server), versioned concurrency-safe writes (`/api/v2/notes`), note import/export (`.txt`, `.md`, `.html`, `.json`, `.pdf`), structured JSON/pretty logging via **Pino**, comprehensive unit & integration test suites (**Jest + React Testing Library** on the frontend; **Mocha + Chai + Sinon + Supertest + nyc** on the backend), and **SonarQube** static code analysis integration.

---

## 1. Project Overview

The Notes Management Application enables authenticated users to create, format, organize, categorize, tag, pin, favorite, search, filter, sort, import, export, edit, and delete personal rich-text notes in a modern SaaS-style workspace. Every database query is strictly scoped by `user_id` using parameterized SQL statements to guarantee complete multi-tenant isolation and prevent SQL injection or cross-user data access.

---

## 2. Features

1. **Authentication & Session Security:**
   - User registration with `bcrypt` password hashing (cost factor `12`) and duplicate email/username prevention (`409 Conflict`).
   - User login issuing a signed JWT inside an `HttpOnly`, `SameSite=Strict` cookie (`secure` in production).
   - Rate-limited login endpoint (`express-rate-limit`) and generic `"Invalid credentials"` responses (`401 Unauthorized`).
   - Protected routes on both backend (`protect` middleware) and frontend (`ProtectedRoute` + Axios `401` interceptor).
   - Current user session lookup (`GET /api/auth/me`), user profile management (`GET/PUT /api/users/profile`), password change (`PUT /api/users/change-password`), and secure logout (`POST /api/auth/logout`).
2. **Notes CRUD, Rich Text Editing & Conflict Recovery:**
   - Create, read, update, and delete personal notes (`GET/POST /api/notes`, `GET/PUT/DELETE /api/notes/:id`) plus versioned concurrency-guarded writes (`/api/v2/notes`).
   - **TipTap Rich Text Editor** with formatting toolbar: Bold, Italic, Strikethrough, Headings (`H1`–`H3`), Bullet Lists, Ordered Lists, Code Blocks, and validated Links (`http://`, `https://`, `mailto:`).
   - Optimistic revision locking (`expected_revision` + `notes_revision_guard` MySQL trigger) with in-editor conflict reconciliation (`Fetch Latest Note`, `Keep Draft & Use Revision`, `Use Server Version`).
   - Pin/unpin and favorite/unfavorite notes, organize with categories and tags, and paginate results.
3. **Search, Filtering & Sorting:**
   - Debounced real-time search (`300ms`) across note `title` and plain-text `content_text` (`?search=`).
   - Filter by All Notes, Pinned (`?pinned=true`), Favorites (`?favorite=true`), Category (`?category=`), and Tag (`?tag=`).
   - Sort notes by Newest First, Oldest First (`?sort=oldest`), Created Date (`?sort=created_desc`), or Title A–Z (`?sort=title`).
4. **Export, Import & Real-Time Event Architecture:**
   - **Export:** Download any owned note as `.txt`, `.md`, or `.pdf` (`GET /api/notes/:id/export?format=txt|md|pdf`).
   - **Import:** Import `.txt`, `.md`, `.html`, or `.json` notes via JSON body (`{ filename, content }`) (`POST /api/v2/notes/import` for account-bound structured import; `POST /api/notes/import` for legacy literal import).
   - **Real-Time Adapter:** Authenticated user-scoped event emitter & Socket.IO room adapter (`server/src/utils/realtime.js`) with verified JWT/cookie room admission, token expiry disconnect timers, and isolated subscriber error handling.
5. **Modern Workspace UI & Accessibility:**
   - Editorial split-screen Auth layout, Dark & Light theme toggle, clickable Dashboard KPI stat cards, **Grid / List view toggle**, and skeleton shimmer loaders.
   - Distraction-free **Editor Focus Mode** (`Esc` to exit), live word/character/reading-time status bar, `Unsaved` badge + `beforeunload` warning, and `Ctrl+S` save shortcut.
   - **Command Palette** (`Ctrl+K`), **Keyboard Shortcuts modal** (`?`), and auto-dismissing **Toast notifications**.
6. **Defense-in-Depth XSS & SQL Injection Protection:**
   - **Server-side:** `utils/sanitize.js` (`sanitize-html`) strips all HTML from titles and permits only safe formatting tags/attributes in note content while stripping `<script>`, `<iframe>`, inline event handlers (`onerror`, `onclick`), `style` attributes, and `javascript:` URLs.
   - **Client-side:** `DOMPurify.sanitize` sanitizes all HTML before editor initialization or preview rendering (`dangerouslySetInnerHTML` is never used), and `sanitizeLinkUrl` validates link protocols.
   - **Database Layer:** 100% parameterized queries via `mysql2/promise` `pool.execute()`.
7. **Centralized Logging & Exception Handling:**
   - **Pino + `pino-http`** structured logging (`pino-pretty` in development, JSON in production) with automatic redaction of cookies, authorization headers, passwords, and tokens.
   - Custom operational `AppError` class, `404` route handler, global Express error middleware, and `uncaughtException` / `unhandledRejection` process handlers.

---

## 3. Technology Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, React Router v7, Tailwind CSS 3, Lucide React, Axios, TipTap (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-link`, `@tiptap/extension-placeholder`), DOMPurify |
| **Backend** | Node.js, Express.js 4, `mysql2/promise` (Connection Pool, Raw Parameterized SQL), `cookie-parser`, `cors`, `pdfkit` |
| **Security & Validation** | `bcrypt` (cost 12), `jsonwebtoken`, `express-validator`, `express-rate-limit`, `sanitize-html` |
| **Logging** | `pino`, `pino-http`, `pino-pretty` |
| **Database** | MySQL 8.0 / MariaDB (InnoDB, `utf8mb4`, Foreign Keys with `ON DELETE CASCADE`, B-Tree & Composite Indexes, `notes_revision_guard` Trigger) |
| **Frontend Testing** | Jest 29, React Testing Library (`@testing-library/react`, `@testing-library/jest-dom`), Babel (`@babel/preset-env`, `@babel/preset-react`), `jest-environment-jsdom` |
| **Backend Testing** | Mocha, Chai, Sinon, Supertest, `nyc` (Istanbul LCOV & text coverage) |
| **Code Quality & Type Checking** | TypeScript (`tsc --noEmit` JSDoc typecheck), SonarQube Community Edition, `sonar-scanner` |

---

## 4. Project Architecture & Folder Structure

```text
cohort-10-mern-20242-muhammad/
├── database/
│   ├── schema.sql                       # MySQL DDL for notes_app and notes_app_test (tables, indexes, trigger)
│   └── 02-grant-test-db.sql             # Docker MySQL grant for notes_app_test
├── docker-compose.yml                   # Optional Docker services (MySQL + SonarQube)
├── sonar-project.properties             # SonarQube static analysis & LCOV configuration
├── package.json                         # Root workspace helper scripts (dev, test, typecheck, build)
├── project-guide.md                     # Detailed project architecture & setup guide
├── README.md                            # Complete project documentation
│
├── server/                              # Express.js Backend API
│   ├── scripts/
│   │   ├── migrateNotesSchema.js        # Idempotent schema & revision trigger migration CLI (npm run db:migrate)
│   │   └── testDb.js                    # CLI script to verify MySQL connection & CRUD
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                    # mysql2 pool, query(), queryText(), testConnection(), transaction()
│   │   │   └── logger.js                # Centralized Pino logger with sensitive field redaction
│   │   ├── controllers/
│   │   │   ├── authController.js        # register, login, logout, getMe
│   │   │   ├── notesController.js       # CRUD, exportNote, importNote (v1 + v2 account/revision checks)
│   │   │   └── userController.js        # getProfile, updateProfile, changePassword
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js        # HttpOnly JWT cookie verification
│   │   │   ├── errorMiddleware.js       # Global Express error handling middleware
│   │   │   ├── rateLimiter.js           # Brute-force protection on login route
│   │   │   └── validateMiddleware.js    # express-validator rules & validation handler
│   │   ├── models/
│   │   │   ├── notesModel.js            # Parameterized SQL queries, revision guards & verifyNotesSchema()
│   │   │   └── userModel.js             # Parameterized SQL queries for users
│   │   ├── routes/
│   │   │   ├── authRoutes.js            # /api/auth routes
│   │   │   ├── notesRoutes.js           # /api/notes and /api/v2/notes protected routers
│   │   │   └── userRoutes.js            # /api/users protected routes
│   │   ├── services/
│   │   │   ├── authService.js           # Password hashing & JWT signing/verification
│   │   │   └── notesService.js          # Ownership enforcement, sanitization, export/import & business logic
│   │   ├── utils/
│   │   │   ├── AppError.js              # Custom operational error class
│   │   │   ├── exporter.js              # Note TXT/PDF export formatting
│   │   │   ├── importer.js              # Safe .txt, .md, .html, .json file parser
│   │   │   ├── realtime.js              # Authenticated user-scoped event emitter & Socket.IO adapter
│   │   │   └── sanitize.js              # Server-side XSS sanitization (sanitize-html)
│   │   └── app.js                       # Express application & /api/health capability reporting
│   ├── tests/
│   │   ├── unit/                        # Mocha + Chai + Sinon unit tests (11 suites, 107 tests)
│   │   └── integration/                 # Supertest integration tests against notes_app_test (2 suites)
│   ├── server.js                        # Server entrypoint, read-only schema check & process exception handlers
│   ├── tsconfig.typecheck.json          # JSDoc TypeScript checking config
│   └── package.json
│
└── client/                              # React (Vite 6) Frontend
    ├── src/
    │   ├── components/
    │   │   ├── auth/                    # AuthSplitLayout, LoginForm, RegisterForm
    │   │   ├── common/                  # Navbar, Sidebar, ProtectedRoute, CommandPalette, KeyboardShortcutsModal, ThemeToggle, InkwellLogo, Modal, ConfirmDeleteModal, Button, Input, Spinner
    │   │   └── notes/                   # NoteCard, NoteList, NoteEditor (TipTap), SearchBar
    │   ├── context/
    │   │   ├── AuthContext.jsx          # Global user authentication context
    │   │   ├── ThemeContext.jsx         # Dark / Light theme state & persistence
    │   │   └── ToastContext.jsx         # Floating toast notifications context
    │   ├── hooks/
    │   │   ├── useAuth.js               # AuthContext consumer hook
    │   │   ├── useDebounce.js           # Debounce hook for search bar
    │   │   └── useNotes.js              # Notes CRUD, pin/favorite & import state hook
    │   ├── pages/
    │   │   ├── DashboardPage.jsx        # Workspace Dashboard with KPI cards, Sidebar, Search, Grid/List & Modals
    │   │   ├── LoginPage.jsx            # Split-layout login view
    │   │   ├── NoteDetailPage.jsx       # Note editor with Focus Mode, status bar, conflict recovery & export
    │   │   ├── ProfilePage.jsx          # User account & password settings view
    │   │   └── RegisterPage.jsx         # Split-layout registration view
    │   ├── services/
    │   │   ├── api.js                   # Axios instance (withCredentials: true + 401 interceptor)
    │   │   ├── authService.js           # Auth & Profile API calls
    │   │   └── notesService.js          # Notes CRUD, v2 writes, import/export & capability detection
    │   ├── utils/
    │   │   └── helpers.js               # DOMPurify text stats/truncation, URL sanitizer, relative time & greeting
    │   ├── App.jsx                      # Routing, global shortcuts (Ctrl+K, ?) & overlays
    │   └── main.jsx                     # React DOM root
    ├── __tests__/                       # Jest + React Testing Library suites (13 suites, 59 tests)
    ├── babel.config.cjs                 # Babel config for Jest
    ├── jest.config.js                   # Jest + JSDOM + LCOV coverage config
    ├── tsconfig.typecheck.json          # JSDoc TypeScript checking config
    ├── vite.config.js                   # Vite configuration
    └── package.json
```

---

## 5. Installation Instructions & MySQL Configuration

### Prerequisites
- **Node.js** v22.12.0+ and **npm** v9+
- **MySQL 8.0+** (via XAMPP / local MySQL server on port `3306`, or Docker)

### Step 1: Database Setup (MySQL)
From the repository root, start your local MySQL server (e.g., via XAMPP Control Panel -> Start MySQL) and import [database/schema.sql](database/schema.sql), which creates both `notes_app` (development/production) and `notes_app_test` (isolated integration test database):

```powershell
# Using XAMPP MySQL CLI from PowerShell:
Get-Content database/schema.sql | & "C:\xampp\mysql\bin\mysql.exe" -u root -p

# Or if mysql is on your PATH (or after adding C:\xampp\mysql\bin to PATH):
Get-Content database/schema.sql | mysql -u root -p

# Or import through the Compose MySQL container:
Get-Content -Raw database/schema.sql | docker compose exec -T mysql mysql -u root -prootpassword
```

Compose initializes the schema automatically when it creates a fresh MySQL data volume. The init script does not rerun for an existing volume; use one of the import commands above when setting up an existing database.

### Step 2: Install Dependencies
From the repository root:
```powershell
npm run install:all
```
*(Or manually run `npm install` inside `server/` and `client/`.)*

---

## 6. Environment Variables & Schema Migration

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env` (for local MySQL installations):
```env
PORT=5000
NODE_ENV=development
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=notes_app
DB_TEST_NAME=notes_app_test
JWT_SECRET=your_super_secret_jwt_key_change_in_production_min_32_chars
CLIENT_ORIGIN=http://localhost:5173
LOG_LEVEL=info
```
*(When using Docker Compose (`docker-compose.yml`), set `DB_USER=notes_user` and `DB_PASSWORD=notes_password` for runtime, or `DB_MIGRATION_USER=root` and `DB_MIGRATION_PASSWORD=rootpassword` when running `npm run db:migrate`. When `NODE_ENV=test` is set during test runs, `server/src/config/db.js` automatically connects to `notes_app_test` so production data in `notes_app` is never modified.)*

### Frontend (`client/.env`)
Copy `client/.env.example` to `client/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

### Run Notes Schema Migration (Setup & Upgrades)
After configuring `server/.env` (with `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_TEST_NAME`, and credentials permitted to alter `notes` and create `notes_revision_guard`—such as `DB_MIGRATION_USER` / `DB_MIGRATION_PASSWORD` in production, or `DB_USER` / `DB_PASSWORD` in development), run the migration before starting the API (and also in test mode for an existing `DB_TEST_NAME` database before running integration tests):

```powershell
# From the repository root:
npm --prefix server run db:migrate

# Also migrate an existing DB_TEST_NAME database before running integration tests:
$previousNodeEnv = $env:NODE_ENV
try {
  $env:NODE_ENV = "test"
  npm --prefix server run db:migrate
} finally {
  $env:NODE_ENV = $previousNodeEnv
}
```
*(API startup only runs read-only schema verification via `verifyNotesSchema()` using the serving account, which only requires DML privileges when `db:migrate` is run separately with migration credentials.)*

---

## 7. Frontend and Backend Commands

### Quick Start (from repository root)
```powershell
# Terminal 1 — Backend (http://localhost:5000)
npm run dev:server

# Terminal 2 — Frontend (http://localhost:5173)
npm run dev:client
```

### Root Workspace Scripts
| Command | Description |
| :--- | :--- |
| `npm run install:all` | Install dependencies for both `server` and `client` |
| `npm run dev:server` | Start backend in development mode with `nodemon` |
| `npm run dev:client` | Start frontend Vite dev server |
| `npm run test:all` | Run both backend unit tests and frontend Jest tests |
| `npm run typecheck` | Run TypeScript JSDoc typechecks for both `client` and `server` |
| `npm run build:client` | Build frontend production bundle |

### Backend (`server/`)
| Command | Description |
| :--- | :--- |
| `npm run dev` | Start backend in development mode with `nodemon` (`http://localhost:5000`) |
| `npm start` | Start backend in production mode (`node server.js`) |
| `npm run db:migrate` | Apply required `notes` columns and `notes_revision_guard` trigger before starting the API |
| `npm run db:test` | Verify MySQL connection pool and execute sample CRUD transaction |
| `npm run typecheck` | Run TypeScript JSDoc typecheck for `server/` |

### Frontend (`client/`)
| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite React development server (`http://localhost:5173`) |
| `npm run build` | Build production bundle into `client/dist/` |
| `npm run preview` | Preview production build locally |
| `npm run typecheck` | Run TypeScript JSDoc typecheck for `client/` |

---

## 8. Testing Commands

### Frontend Unit Tests (Jest + React Testing Library)
```powershell
cd client

# Run all 13 frontend test suites (59 unit tests)
npm test

# Run tests and generate LCOV + text coverage report (client/coverage/lcov.info)
npm run test:coverage
```

### Backend Unit & Integration Tests (Mocha + Chai + Sinon + Supertest + nyc)
```powershell
cd server

# Run all 11 backend unit test suites (107 unit tests, Sinon DB mocks, no MySQL required)
npm test

# Run live MySQL integration tests against isolated notes_app_test database
npm run test:integration

# Run all backend tests (unit + integration) and generate LCOV coverage (server/coverage/lcov.info)
npm run coverage
```

---

## 9. SonarQube Instructions

The project includes [sonar-project.properties](sonar-project.properties) pre-configured for both `client/src` and `server/src` along with LCOV coverage reports (`client/coverage/lcov.info` and `server/coverage/lcov.info`).

1. **Start SonarQube Server via Docker:**
   ```powershell
   docker run -d --name sonarqube -p 127.0.0.1:9000:9000 sonarqube:community
   ```
2. **Create Project & Generate Token:**
   - Open `http://localhost:9000` in your browser and log in with `admin` / `admin`.
   - Create a local project with Project Key `notes-app` and generate an analysis token.
3. **Generate Fresh Coverage Reports:**
   ```powershell
   npm --prefix server run coverage
   npm --prefix client run test:coverage
   ```
4. **Run SonarScanner from Repository Root:**
   ```powershell
   npx sonar-scanner -D"sonar.token=YOUR_SONAR_TOKEN"
   ```
5. **View Quality Gate Report:**
   - Open `http://localhost:9000/dashboard?id=notes-app`.

---

## 10. API Documentation

All JSON API responses follow the consistent JSON envelope (except `GET /api/notes/:id/export`, which returns a binary/text file attachment on `200`):
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": { ... }
}
```

### Health & Capabilities Endpoint
| Method | Endpoint | Auth | Description | Status Codes |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/health` | No | Health status and advertised v2 write capability flags | `200` |

### Authentication Endpoints (`/api/auth`)
| Method | Endpoint | Auth | Description | Status Codes |
| :--- | :--- | :---: | :--- | :--- |
| `POST` | `/api/auth/register` | No | Register a new user (`username`/`name`, `email`, `password`) | `201`, `400`, `409` |
| `POST` | `/api/auth/login` | No | Authenticate user and set `HttpOnly` JWT cookie | `200`, `400`, `401`, `429` |
| `POST` | `/api/auth/logout` | No | Clear `HttpOnly` JWT cookie | `200` |
| `GET` | `/api/auth/me` | Yes | Return currently authenticated user | `200`, `401`, `404` |

### Notes Endpoints (`/api/notes` & `/api/v2/notes`)
| Method | Endpoint | Auth | Description | Status Codes |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/notes` | Yes | List user's notes (`?search=`, `?pinned=true`, `?favorite=true`, `?category=`, `?tag=`, `?sort=newest\|oldest\|created_desc\|title`, `?page=`, `?limit=`) | `200`, `400`, `401` |
| `GET` | `/api/notes/:id` | Yes | Retrieve a single note owned by current user (includes `revision`) | `200`, `401`, `404` |
| `POST` | `/api/notes` | Yes | Create a new sanitized rich-text note (`title`, `content`, `category`, `tags`, `is_pinned`, `is_favorite`) | `201`, `400`, `401` |
| `POST` | `/api/v2/notes` | Yes | Account-bound create requiring `X-Expected-User-Id` header | `201`, `400`, `401`, `409` |
| `PUT` | `/api/notes/:id` | Yes | Update an owned note | `200`, `400`, `401`, `404`, `409` |
| `PUT` | `/api/v2/notes/:id` | Yes | Revision-guarded update requiring `expected_revision` (and optional conditional flag guards) | `200`, `400`, `401`, `404`, `409` |
| `DELETE` | `/api/notes/:id` | Yes | Permanently delete an owned note | `200`, `401`, `404` |
| `GET` | `/api/notes/:id/export` | Yes | Export an owned note as `.txt`, `.md`, or `.pdf` (`?format=txt\|md\|pdf`). Returns a file buffer attachment with `Content-Type` and `Content-Disposition` headers (not a JSON envelope) on `200`. | `200`, `400`, `401`, `404` |
| `POST` | `/api/notes/import` | Yes | Legacy literal text import accepting a JSON body `{ filename?, content }` (not multipart upload); preserves lines as escaped text | `201`, `400`, `401` |
| `POST` | `/api/v2/notes/import` | Yes | Account-bound import accepting a JSON body `{ filename, content }` (not multipart upload) and requiring `X-Expected-User-Id`. Provide `filename` with a matching extension (`.txt`, `.md`, `.html`, `.json`) for structured parsing; if `filename` is omitted, `content` is imported as literal text without structured metadata (`category`, `tags`). | `201`, `400`, `401`, `409` |

### User Profile Endpoints (`/api/users`)
| Method | Endpoint | Auth | Description | Status Codes |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/users/profile` | Yes | Get current user profile | `200`, `401`, `404` |
| `PUT` | `/api/users/profile` | Yes | Update username/email (requires `currentPassword` for email change) | `200`, `400`, `401`, `409` |
| `PUT` | `/api/users/change-password` | Yes | Update password (`currentPassword`, `newPassword`) | `200`, `400`, `401` |

---

## 11. Application Screens

1. **Login & Registration Pages (`/login`, `/register`):**
   - Editorial split-screen authentication layout with inline validation, password confirmation feedback, and responsive mobile branding.
2. **Workspace Dashboard (`/dashboard`):**
   - Personalized greeting, 4 clickable KPI stat cards (`Total Notes`/`Matching Notes`, `Pinned`, `Favorites`, `Categories`), responsive Sidebar, debounced SearchBar with Grid/List view toggle, file import, and quick note creation modal.
3. **Rich Text Note Editor (`/notes/:id`):**
   - TipTap editor with formatting toolbar, Focus Mode (`Esc`), live word/character/reading-time status bar, `Unsaved` indicator, `Ctrl+S` save, TXT/PDF export, delete confirmation, and version-conflict reconciliation panel.
4. **User Profile (`/profile`):**
   - Account details, username/email update with current-password verification, and password management.
5. **Global Productivity Overlays:**
   - Command Palette (`Ctrl+K`) for instant note search/navigation and Keyboard Shortcuts cheatsheet modal (`?`).

---

## License

MIT License
