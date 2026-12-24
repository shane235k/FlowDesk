# FlowDesk

**FlowDesk** is a multi-workspace MERN-stack project and task management SaaS platform inspired by Jira's clean, structured visual hierarchy. It solves the challenge of coordinating multiple teams, isolated projects, role-based permissions, and real-time task progress across multiple synchronized views from a single source of truth.

---

## Core Features & Functionality

- **Public Showcase & Session-Aware Navigation:** Translucent glass navbar across the Landing Page (`/`), Features (`/features`), Solutions (`/solutions`), Pricing (`/pricing`), and About (`/about`) pages with live session detection (`Sign in` / `Create Free Account` when logged out; `Go to Dashboard` / `Sign out` when authenticated).
- **Authentication & Onboarding Persistence:** Registration, login, stateless logout, 15-minute single-use password reset, profile/preferences (display timezone, email notification preference), password change with `tokenVersion` session invalidation, and backend-persisted `isOnboarded` / `onboardedAt` tracking.
- **Multi-Workspace & Team Management:** Create and switch workspaces, Owner/Admin/Member roles, GitHub-style user search suggestions with avatars (up to 5 results), email invitations with expiration/revocation, a dedicated Pending Invitations page (`/invitations`) to accept or decline invites, ownership transfer, and workspace deletion.
- **Projects & RBAC:** Workspace-isolated projects (`Planning`, `Active`, `On Hold`, `Completed`, `Archived`), project-level `managerId` and `memberIds`, adding members to entire projects, one-click add-and-assign on tasks, and strict backend-enforced permissions.
- **Four Synchronized Task Views & Dedicated Task Detail Page:** **Kanban Board** (drag-and-drop), **List/Table** (sort & paginate), **Calendar** (month view), and **Timeline/Gantt** — all backed by one authoritative `Task` collection, plus a two-column Task Detail Page (`/projects/:projectId/tasks/:taskId`), sleek pill-based Quick Create modals, 5-level priority indicators (`Lowest`, `Low`, `Medium`, `High`, `Highest`), and direct calendar date pickers.
- **Collaboration & Realtime:** Persistent task comments with `@mentions`, append-only activity logs, recipient-scoped notifications (including a 15-minute due-soon/overdue scheduler and invitation click-through), and JWT-authenticated **Socket.IO** rooms with multi-tab server-side eviction on membership removal.
- **Dashboard, Analytics & Global Search:** Personal dashboard metrics, workspace/project analytics aggregations, and workspace-isolated global search.
- **Task Attachments:** Multer multipart upload (5 MB max, MIME + magic-byte signature validation, UUID storage names, authorized streaming download, and automatic file cleanup on task/project/workspace deletion).

---

## Technology Stack

- **Frontend:** React 19, Vite, JavaScript (ES Modules), Tailwind CSS v4, React Router, Axios, Socket.IO Client, Lucide React.
- **Backend:** Node.js, Express.js (ES Modules), Mongoose, Socket.IO, Zod, JWT (`HS256`), `bcryptjs`, Multer, Helmet, `express-rate-limit`.
- **Database:** Local MongoDB Community Server (`mongodb://127.0.0.1:27017/flowdesk`).

---

## Application Architecture

FlowDesk follows a **modular, layered MERN architecture** with strict backend authorization, workspace isolation, and a single source of truth for all task views and analytics.

```mermaid
flowchart TB
  subgraph Client["Frontend (React + Vite + Tailwind CSS)"]
    Public["Public Pages & Glass Navbar"]
    Shell["AppShell (Sidebar, Topbar, Global Search)"]
    Contexts["AuthContext • WorkspaceContext • SocketContext"]
    Views["Board • List • Calendar • Timeline • TaskDetailPage"]
    Public --> Contexts
    Shell --> Views
    Views --> Contexts
  end

  subgraph Server["Backend (Node.js + Express + Socket.IO)"]
    Security["Helmet • CORS • Rate Limiter • Zod Validation"]
    AuthRBAC["requireAuth (JWT + tokenVersion) • Workspace & Project RBAC"]
    Modules["Modular Services (Auth, Workspaces, Invitations, Projects, Tasks, Comments, Attachments, Activity, Notifications, Analytics, Search)"]
    Realtime["Socket.IO Server (Personal, Workspace & Project Rooms)"]
    Scheduler["Due-Date & Overdue Reminder Scheduler (15 min)"]
    Security --> AuthRBAC --> Modules
    Modules -->|Post-commit emit| Realtime
    Scheduler --> Modules
  end

  subgraph Data["Persistence & Storage"]
    Mongo[("MongoDB Standalone (10 Collections)")]
    Uploads["Local Disk (server/uploads/UUID files)"]
  end

  Contexts -->|"REST /api/v1 (Bearer JWT)"| Security
  Contexts -->|"WebSocket (JWT Handshake)"| Realtime
  Modules --> Mongo
  Modules --> Uploads
  Realtime -->|"Verify membership & evict"| Mongo
```

### 1. Frontend Architecture (`/client`)
- **Context & Session State:**
  - `AuthContext` restores sessions on load via `GET /api/v1/users/me`, exposes `markOnboarded()`, and clears tokens on logout or `401` invalidation.
  - `WorkspaceContext` tracks `loadedUserId` alongside `loading` so route guards never flash `/onboarding/workspace` during page reloads, and manages active workspace switching (`localStorage` + API refresh).
  - `SocketContext` maintains the authenticated Socket.IO connection and room subscriptions (`workspace:join`, `project:join`).
- **Single Source of Truth for Tasks (`useProjectTasks`):** Board, List, Calendar, Timeline, and the dedicated `TaskDetailPage` all operate on the same underlying `Task` records, with optimistic status transitions and automatic rollback on authorization or version conflicts.
- **Design System:** Centralized CSS custom properties in `client/src/styles/tokens.css` enforce the `#FFFFFF` / `#1868DB` / neutral-grey palette with semantic colors restricted to SVG work-type and priority icons.

### 2. Backend Request & RBAC Pipeline (`/server`)
- **Middleware Chain:** Every API request passes through `helmet`, `cors`, JSON size limits, endpoint-specific rate limiters (`auth`), `requireAuth` (verifies `HS256` JWT and matches `User.tokenVersion` against MongoDB), `requireWorkspaceMember` / `requireWorkspaceRole` / `requireProjectAccess` RBAC guards, and Zod schema validation (`validate.middleware.js`).
- **Domain Modules (`server/src/modules/`):** Each feature (`auth`, `users`, `workspaces`, `memberships`, `invitations`, `projects`, `tasks`, `comments`, `attachments`, `activity`, `notifications`, `analytics`, `search`) separates routes, Zod schemas, controllers, services, and Mongoose models.
- **Error Handling:** `asyncHandler` and `AppError` route all operational and unexpected errors to a centralized Express error middleware that normalizes HTTP `400/401/403/404/409` responses without exposing stack traces in production.

### 3. Data Model & Standalone Consistency
- **Collections:** `User`, `Workspace`, `WorkspaceMember`, `Invitation`, `Project`, `Task`, `Comment`, `Attachment`, `ActivityLog`, and `Notification`.
- **Workspace & Project Isolation:** Every project and task is scoped by `workspaceId`, with `Task.workspaceId` always derived server-side from its verified parent `Project`. Project membership is stored in `Project.memberIds` alongside `Project.managerId`.
- **Standalone MongoDB Reliability:** Designed for standalone MongoDB without replica-set transaction requirements, using atomic `findOneAndUpdate($inc)` for concurrent project task keys (`CORE-1`, `CORE-2`, ...) and ordered writes with compensating rollbacks (e.g., workspace cleanup if initial Owner membership fails, project membership cleanup when removing workspace members, and disk file cleanup if attachment metadata persistence fails).

### 4. Real-Time Delivery & File Security
- **Socket.IO (`server/src/realtime/`):** Authenticates JWT + `tokenVersion` during handshake, auto-joins the user's private `user:<id>` room, validates MongoDB membership before joining `workspace:<id>` or `project:<id>` rooms, emits events only after database writes succeed, and evicts all active sockets of a removed user.
- **Attachments (`upload.middleware.js` + `attachments.service.js`):** Validates file size (`5 MB`), extension, MIME type, and file magic bytes; stores files with server-generated UUID names outside public static serving; and streams downloads only after verifying task/project authorization.

### Project Folder Structure

```text
TaskManagement/
├── client/                  # React + Vite + Tailwind frontend
│   ├── public/images/       # Public hero image (hero.png)
│   ├── src/
│   │   ├── components/      # Reusable UI primitives (ui/) & AppShell (layout/)
│   │   ├── context/         # AuthContext, WorkspaceContext, SocketContext
│   │   ├── features/tasks/  # Board, List, Calendar, Timeline, QuickCreate modals, Collaboration
│   │   ├── hooks/           # useProjectTasks shared state & realtime sync
│   │   ├── pages/           # public/ (Landing, Features, Solutions, Pricing, About),
│   │   │                    # auth/, Onboarding, Dashboard, MyTasks, Projects,
│   │   │                    # TaskDetailPage, InvitationsPage, Team, Analytics, Settings
│   │   ├── services/        # Axios API & Socket services
│   │   ├── styles/tokens.css
│   │   └── utils/           # taskUtils, activityUtils
│   └── tests/               # Frontend unit tests
├── server/                  # Node.js + Express + Mongoose backend
│   ├── src/
│   │   ├── config/          # env.js (Zod startup validation), db.js
│   │   ├── middleware/      # auth, rbac, validate, upload, rateLimit, error
│   │   ├── modules/         # auth, users, workspaces, memberships, invitations,
│   │   │                    # projects, tasks, comments, attachments, activity,
│   │   │                    # notifications, analytics, search
│   │   ├── realtime/        # socket.js & emitter.js
│   │   └── scripts/         # seedTestUser3.js (optional mock data seeder)
│   └── tests/               # Automated API, RBAC, Socket.IO & E2E tests
├── Design_ref/              # Jira visual reference screenshots
├── PRODUCT_SPEC.md          # Authoritative product specification
├── TECHNICAL_ARCHITECTURE.md
└── README.md
```

---

## Setup & Installation Instructions

### Prerequisites

- **Node.js** `v22+` and **npm** `v10+`
- **MongoDB Community Server** running locally on `127.0.0.1:27017`

### 1. Clone the Repository

```bash
mkdir TaskManagement
cd TaskManagement
git clone https://github.com/shane235k/FlowDesk
```

### 2. Configure Environment Variables
Copy `server/.env.example` to `server/.env` and set a strong `JWT_SECRET`:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/flowdesk
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace-with-a-long-random-secret-key-at-least-32-chars
JWT_EXPIRES_IN=24h
UPLOAD_DIR=uploads
```

> **Note:** Use `127.0.0.1` instead of `localhost` on Windows Node.js v22 to avoid IPv6 `::1` connection issues if `mongod` binds to IPv4 only.

### 3. Install Dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 4. (Optional) Seed Mock Demo Data

```bash
cd server
npm run seed:test3
```

Creates `test3@mail.com` (`Password123!`) with 1 workspace (`FlowDesk Product HQ`), 3 projects (`CORE`, `MOB`, `DOC`), and 14 tasks/epics/stories/bugs.

---

## Running the Application

Run both servers in separate terminals:

```bash
# Terminal 1 — Backend API & Socket.IO (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend Vite Dev Server (http://localhost:5173)
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

## Testing & Verification

All backend tests run against an isolated `flowdesk_test` database (`mongodb://127.0.0.1:27017/flowdesk_test`) and never modify the `flowdesk` development database.

```bash
# Backend automated test suite (58 tests across 6 suites)
cd server && npm test

# Frontend utility tests (6 tests)
cd client && npm test

# Frontend production build
cd client && npm run build
```

## API & RBAC Summary

- **Base URL:** `/api/v1`
- **Workspace Roles (`WorkspaceMember`):** `Owner`, `Admin`, `Member`
- **Project Authority (`Project`):** `managerId` (Project Manager) + `memberIds`
  - `Owner` / `Admin`: full workspace & project access (only `Owner` can transfer ownership or delete a workspace).
  - `Project Manager`: full management of projects where `managerId === userId` (including marking tasks `Done`).
  - `Member`: views accessible projects; on assigned tasks, can transition `To Do → In Progress`, `In Progress → In Review`, `In Review → In Progress`, toggle checklist items, comment, and upload attachments (cannot mark `Done` or edit protected fields).


## Socket.IO & Attachment Storage

- **Socket.IO:** Handshake verifies `HS256` JWT + `User.tokenVersion`. Server auto-joins `user:<id>` and authorizes `workspace:join` and `project:join` against MongoDB. Removing a member evicts all of their active sockets server-side.
- **Attachments:** Stored outside static serving under `server/uploads/<workspaceId>/` using UUID filenames (`5 MB` limit, MIME + magic-byte validation). Downloaded only via authorized streaming (`/api/v1/workspaces/:workspaceId/tasks/:taskId/attachments/:attachmentId/download`).


## Known Limitations

- **SMTP / Email Delivery:** No external SMTP provider is configured in MVP; in `NODE_ENV=development`, password-reset and invitation links are logged to the backend console.
- **Single-Instance Scheduler:** The 15-minute due-date/overdue reminder scheduler runs in-process and assumes a single Node.js server instance.
- **Local Attachment Storage:** Attachments are stored on local disk (`server/uploads/`), so backups should include both MongoDB and the `server/uploads/` directory.
- **P2 Features Deferred:** Task dependencies, critical-path calculation, recurring tasks, time tracking, and report exports are deferred per `PRODUCT_SPEC.md`.

---

## AI Development Experience-How Code0 was Used

1. **Activity 1 — Onboarding Persistence & Reload Race-Condition Fix**
   - **How AI assisted:** Designed and implemented persistent `isOnboarded` / `onboardedAt` tracking on the `User` model (`user.model.js`), automatic backfill for existing workspace members (`users.service.js`, `auth.service.js`, `workspaces.service.js`), and `loadedUserId`-based loading synchronization in `WorkspaceContext.jsx` + route guards in `App.jsx` and `OnboardingWorkspacePage.jsx`.
   - **Verification:** Added automated backend tests (`20` and `21` in `server/tests/workspace.test.js`) verifying `isOnboarded` transitions on workspace creation, invitation acceptance, and legacy membership sync; verified frontend production build and unit tests.
   - **Outcome:** Eliminated the reload-to-onboarding redirect race condition and persisted onboarding completion in MongoDB.

2. **Activity 2 — Workspace & Project RBAC with One-Step Task Assignment**
   - **How AI assisted:** Kept backend `assertAssigneeInProject` enforcement intact in `tasks.service.js` while adding project-wide member addition (`ProjectDetailPage.jsx`) and a one-click `"Workspace members (add & assign)"` flow in `TaskDetailPage.jsx` and `QuickCreateTaskModal.jsx` that calls `addProjectMember` before assigning a task.
   - **Verification:** Verified all backend RBAC and project/task tests (`npm test` in `server`) and frontend build (`vite build`) pass without weakening project-level isolation.
   - **Outcome:** Managers can grant full project access or add-and-assign a teammate directly from task creation/detail views while preserving strict server-side authorization.

3. **Activity 3 — Dedicated Task Detail Page, 5-Level Priorities & Direct Date Pickers**
   - **How AI assisted:** Built the full-width two-column `TaskDetailPage.jsx`, replaced the 4-level priority model (`Urgent`) with the 5-level scale (`Lowest`, `Low`, `Medium`, `High`, `Highest`) and unique SVGs in `PriorityIcon.jsx`, fixed the `listProjectMembers` array-unpacking crash, and created `DatePickerButton.jsx` using `showPicker()` so date pills open the native calendar directly.
   - **Verification:** Updated `server/tests/analyticsSearch.test.js` for the 5-level priority enum, ran the full 58-test backend suite and 6-test frontend suite, and verified `vite build`.
   - **Outcome:** Unified all task clicks across Board, List, Calendar, Timeline, Dashboard, and Search onto `/projects/:projectId/tasks/:taskId` with consistent controls.

4. **Activity 4 — GitHub-Style Invitation Suggestions & Pending Invitations Page**
   - **How AI assisted:** Implemented `GET /api/v1/workspaces/:workspaceId/invitations/suggestions` (up to 5 non-member candidates with `avatarUrl`) and `GET /api/v1/invitations/mine` + accept/decline by ID in `invitations.service.js`, built `InvitationsPage.jsx`, upgraded `TeamPage.jsx` with debounced avatar search suggestions, and wired `Topbar.jsx` notification clicks to `/invitations`.
   - **Verification:** Added tests `22` and `23` in `server/tests/workspace.test.js` covering suggestion limits, RBAC, email isolation, and accept/decline flows; ran `npm test` in `server` (58/58 passing) and `npm run build && npm test` in `client`.
   - **Outcome:** Collaborators can be discovered by name/email with avatars and can review, accept, or decline pending workspace invitations directly from notifications.
