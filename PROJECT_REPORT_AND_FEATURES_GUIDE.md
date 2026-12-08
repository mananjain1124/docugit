# OfficeGit – Complete Functionality, Architecture & B.Tech Project Report Guide

**Project Title:** OfficeGit: A Git-Inspired Version-Controlled Document Management and Collaboration System  
**Degree:** B.Tech Computer Science & Engineering (Final Year Project)  
**Team Members:**
- **Lakshya Jain (TCA2309120):** Backend Architecture, MongoDB Atlas Database Design, Git Version-Control Engine & RBAC Security Lead
- **Manan Jain (TCA2309123):** Frontend React/Tailwind UI/UX, Interactive Conflict Resolution, Real-Time Socket.IO Integration & QA Lead

---

## 1. Executive Summary & Problem Statement

Traditional document workflows rely heavily on ad-hoc file copies (`Report_final_v2_revised.docx`) sent over email or chat, causing overwritten edits, missing change attribution, unclear approval status, and no structured way to merge parallel contributions. While software engineers solve this cleanly with Git and GitHub, non-code documents lack an accessible, browser-based equivalent with formal governance.

**OfficeGit** adapts Git version-control primitives—**commits, immutable version history, line diffs, non-destructive rollbacks, isolated branches, merge requests, three-way text merging, conflict resolution, and audit trails**—specifically for collaborative text and extracted office documents (`.txt`, `.md`, `.pdf`, `.doc`, `.docx`), combined with enterprise **role-based access control (RBAC)**, a **7-state approval lifecycle**, **Socket.IO live notifications/presence**, a **workspace analytics dashboard**, and a **Manifest V3 Chrome Extension**.

### Engineering Scope & Honest Design Boundaries
- Text extracted from `.pdf`, `.docx`, and `.doc` files is stored, versioned, diffed, branched, and three-way merged cleanly as UTF-8 text. Binary formatting/layout preservation (binary Word XML/PDF binary streams) is explicitly outside scope so merges remain transparent, human-verifiable, and conflict-resolvable line by line.
- Real-time collaboration uses event-driven Socket.IO presence (who is viewing which document and branch) and live notifications/refresh broadcasts, rather than conflict-free replicated data types (CRDTs) for simultaneous character-level typing, aligning intentionally with Git's explicit commit/branch/merge model.

---

## 2. Technology Stack

| Layer | Technologies Used |
|---|---|
| **Frontend SPA** | React 19, Vite 8, Tailwind CSS 3, React Router DOM 6, Axios, Lucide React, React Hot Toast, Socket.IO Client |
| **Backend API & Realtime** | Node.js 20, Express 4, Socket.IO 4, Mongoose 8 ODM, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, `helmet`, `cors`, `express-rate-limit` |
| **Document Parsing & Diff/Merge** | `multer` (in-memory upload buffer), `pdf-parse`, `mammoth` (`.docx`), `word-extractor` (`.doc`), `diff` (`diffLines` & `diffArrays`) |
| **Database** | MongoDB Atlas (Production/Cloud), `mongodb-memory-server` (Isolated automated tests) |
| **Browser Extension** | Chrome Extension Manifest V3 (`popup.html/js`, `background.js`, `options.html/js`) |
| **Testing & Containers** | Jest 30, Supertest 7, Docker, Docker Compose, Nginx Alpine reverse proxy |

---

## 3. System Architecture

```mermaid
flowchart TD
    User["User Browser (React + Vite SPA)"] -->|REST + JWT| Nginx["Nginx / Vite Proxy"]
    Ext["Chrome Extension (MV3)"] -->|REST + JWT| API["Node.js + Express REST API"]
    User <-->|WebSocket + JWT| Socket["Socket.IO Server"]
    Nginx -->|/api/*| API
    Nginx -->|/socket.io/*| Socket

    subgraph Backend ["Server Application (server/)"]
        API --> AuthMW["RBAC & JWT Middleware"]
        AuthMW --> Controllers["Controllers (Auth, Docs, Branch, MR, Workflow, Comments, Analytics, Notifications)"]
        Controllers --> Services["Domain Services (Version, Branch, MR, Workflow, Audit, Notification)"]
        Services --> Engines["Diff & 3-Way Merge Engines (diffEngine.js, mergeEngine.js)"]
        Services --> Parsers["File Parsers (pdf-parse, mammoth, word-extractor)"]
        Services --> Socket
    end

    Services -->|Mongoose ODM| Atlas[("MongoDB Atlas Cluster")]
```

### Repository Structure

- `client/` – React frontend application:
  - `src/context/AuthContext.jsx`, `DocumentContext.jsx`, `SocketContext.jsx`
  - `src/pages/LoginPage.jsx`, `DashboardPage.jsx`, `DocumentPage.jsx`, `DiffPage.jsx`, `ExplorePage.jsx`, `AnalyticsPage.jsx`
  - `src/components/Navbar.jsx`, `NotificationsMenu.jsx`, `DocumentCard.jsx`, `BranchDropdown.jsx`, `NewBranchModal.jsx`, `VersionTimeline.jsx`, `DiffViewer.jsx`, `MergeRequestPanel.jsx`, `WorkflowBanner.jsx`, `CommentsPanel.jsx`, `AccessControlModal.jsx`, `FileUpload.jsx`, `ConfirmModal.jsx`
  - `Dockerfile`, `nginx.conf`
- `server/` – Node.js/Express backend + Socket.IO:
  - `server.js` (HTTP + Express + Socket.IO server entry)
  - `config/db.js` (Atlas / in-memory test database connector)
  - `models/` (`User.js`, `Document.js`, `Version.js`, `Branch.js`, `MergeRequest.js`, `Comment.js`, `AccessRequest.js`, `AuditLog.js`, `Notification.js`)
  - `middlewares/` (`auth.js`, `validate.js`)
  - `routes/` (`auth.js`, `documents.js`, `versions.js`, `notifications.js`)
  - `controllers/` (`authController.js`, `documentController.js`, `branchController.js`, `mergeRequestController.js`, `workflowController.js`, `commentController.js`, `analyticsController.js`, `notificationController.js`, `versionController.js`)
  - `services/` (`versionService.js`, `branchService.js`, `mergeRequestService.js`, `workflowService.js`, `auditService.js`, `notificationService.js`, `socketService.js`)
  - `utils/` (`diffEngine.js`, `mergeEngine.js`)
  - `tests/` (`api.test.js`, `branch.test.js`, `mergeRequest.test.js`)
  - `Dockerfile`
- `extension/` – Chrome Manifest V3 extension (`manifest.json`, `background.js`, `popup.html/js/css`, `options.html/js`)
- `docker-compose.yml` – Full-stack container orchestration

---

## 4. Database Design & Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Document : creates
    User ||--o{ Version : authors
    User ||--o{ Branch : creates
    User ||--o{ MergeRequest : opens
    User ||--o{ Comment : writes
    User ||--o{ AuditLog : performs
    User ||--o{ Notification : receives

    Document ||--o{ Version : contains
    Document ||--o{ Branch : tracks
    Document ||--o{ MergeRequest : has
    Document ||--o{ Comment : discusses
    Document ||--o{ AccessRequest : receives
    Document ||--o{ AuditLog : records

    Branch }o--|| Version : "baseVersionId / headVersionId"
    MergeRequest }o--|| Version : "base / source / target / mergedVersionId"
    Comment }o--o| MergeRequest : "optional MR thread"
```

### Collection Summary

1. **`User` (`server/models/User.js`)**: `username`, `email`, hashed `password` (`bcryptjs` cost 12, `select: false`), `role` (`viewer | editor | approver | admin`).
2. **`Document` (`server/models/Document.js`)**: `title`, `description`, `tags[]`, `createdBy`, `defaultBranch` (default `'main'`), `currentVersionId`, `versions[]`, `fileType` (`text | pdf`), `visibility` (`private | public`), `accessControl` (`owner`, `editors[]`, `viewers[]`, `approvers[]`), `workflowStatus`, `workflowHistory[]`, `publishedVersionId`, `publishedAt`.
3. **`Version` (`server/models/Version.js`)**: `documentId`, `versionNumber`, `content` (max 1MB), `author`, `parentVersionId`, `branchName`, `message`, `isApproved`, `mergeMetadata` (`mergeRequestId`, `sourceBranch`, `targetBranch`, `mergedFromVersionId`, `secondParentVersionId`).
4. **`Branch` (`server/models/Branch.js`)**: `name`, `documentId`, `baseVersionId`, `headVersionId`, `createdBy`, `isDefault`. Enforces unique compound index `{ documentId: 1, name: 1 }`.
5. **`MergeRequest` (`server/models/MergeRequest.js`)**: `documentId`, `mrNumber`, `title`, `description`, `sourceBranch`, `targetBranch`, `baseVersionId`, `sourceVersionId`, `targetVersionId`, `createdBy`, `reviewers[]`, `status` (`open | approved | changes_requested | merged | closed`), `hasConflicts`, `conflictCount`, `mergedBy`, `mergedAt`, `mergedVersionId`, `decisions[]`.
6. **`Comment` (`server/models/Comment.js`)**: `documentId`, `mergeRequestId` (optional), `versionId` (optional), `author`, `body`, `lineNumber` (optional), `commentType` (`general | review | inline | decision`), `resolved`.
7. **`AccessRequest` (`server/models/AccessRequest.js`)**: `documentId`, `userId`, `requestedRole`, `status` (`pending | approved | rejected`).
8. **`AuditLog` (`server/models/AuditLog.js`)**: `documentId`, `action` (`CREATE`, `EDIT`, `ROLLBACK`, `APPROVE`, `ACCESS_CHANGE`, `BRANCH_CREATE`, `BRANCH_DELETE`, `MR_CREATE`, `MR_REVIEW`, `MR_MERGE`, `MR_CLOSE`, `WORKFLOW_TRANSITION`, `COMMENT_CREATE`), `performedBy`, `metadata`.
9. **`Notification` (`server/models/Notification.js`)**: `recipient`, `actor`, `documentId`, `type`, `title`, `message`, `link`, `read`.

---

## 5. Detailed Explanation of Every Functionality & Feature

### Feature 1: Authentication, Rate Limiting & Validation
- **Files:** `server/controllers/authController.js`, `server/middlewares/validate.js`, `client/src/context/AuthContext.jsx`
- **How it works:** Users register/login via `/api/auth/register` and `/api/auth/login`. Passwords are salted and hashed via `bcryptjs` (salt rounds = 12). Successful auth signs a JWT containing `{ id, email, role }`.
- **Security Hardening:** `helmet()` sets security HTTP headers; `express-rate-limit` limits `/api/auth` to 100 requests per 15-minute window; `express-validator` enforces strong field validation and MongoDB ObjectId formats before controllers run.

### Feature 2: Multi-Format Document Creation & Ingestion
- **Files:** `server/controllers/documentController.js`, `client/src/pages/DashboardPage.jsx`, `client/src/components/FileUpload.jsx`
- **How it works:**
  - **Direct Text Creation (`POST /api/documents`)**: Accepts `title`, `description`, `tags`, `content`, `message`, and `visibility`.
  - **File Upload (`POST /api/documents/upload`)**: Multer buffers files up to 10MB in memory (`ALLOWED_EXTENSIONS = ['.txt', '.pdf', '.doc', '.docx', '.md']`) and extracts text cleanly: `.txt`/`.md` via UTF-8 buffer decoding, `.pdf` via `pdf-parse`, `.docx` via `mammoth`, and `.doc` via `word-extractor`.
  - Immediately creates `Version` v1 and auto-provisions the default `main` `Branch`.

### Feature 3: Strict Per-Document Role-Based Access Control (RBAC) & ACL Management
- **Files:** `server/middlewares/auth.js` (`hasUserAccess`, `checkDocumentAccess`, `checkVersionAccess`), `client/src/components/AccessControlModal.jsx`
- **How it works:**
  - Access is evaluated strictly per document using `accessControl.owner`, `editors[]`, `approvers[]`, `viewers[]`, plus `visibility` (`public` grants read-only access) and global `admin`.
  - Having a global user role (`editor` or `approver`) never grants access to someone else's unassigned private document.
  - **Access Requests:** Users viewing public documents can click **Request Edit Access**, creating an `AccessRequest` and notifying the owner. Owners approve/reject directly from `NotificationsMenu`.
  - **Owner ACL Modal:** Owners can search users (`GET /api/auth/users?q=`), assign/remove `editors`, `approvers`, and `viewers`, and edit document `tags`, `description`, and `visibility` (`PATCH /api/documents/:id`).

### Feature 4: Immutable Versioning, Line-by-Line Diff & Non-Destructive Rollback
- **Files:** `server/services/versionService.js`, `server/utils/diffEngine.js`, `client/src/components/VersionTimeline.jsx`, `client/src/pages/DiffPage.jsx`
- **How it works:**
  - Every save creates an immutable `Version` snapshot linked via `parentVersionId` and prevents empty-diff duplicate commits (returns HTTP `409`).
  - **Line Diffing:** `computeDiff()` uses `Diff.diffLines()` to return structured `added`, `removed`, and `unchanged` lines plus line numbers and summary statistics. Binary-like content triggers a safe heuristic fallback.
  - **Non-Destructive Rollback:** Rolling back (`POST /api/versions/:id/rollback`) never deletes history; instead, it creates a brand-new version with the older version's content on the active branch and records a `ROLLBACK` audit log entry.

### Feature 5: Git-Inspired Branching Engine
- **Files:** `server/models/Branch.js`, `server/services/branchService.js`, `server/controllers/branchController.js`, `client/src/components/BranchDropdown.jsx`, `client/src/components/NewBranchModal.jsx`
- **How it works:**
  - Every document maintains branches pointing to `baseVersionId` and an independent `headVersionId`.
  - Commits on a feature branch (e.g., `feature-ui`) advance only that branch's `headVersionId`, leaving `main` completely isolated until merged.
  - Users can switch branches in `DocumentPage`, inspect branch HEADs, filter the timeline between **All Commits** and **Current Branch only**, and delete non-default branches (enforcing that `main` cannot be deleted).

### Feature 6: Merge Requests & Deterministic 3-Way Text Merge Engine
- **Files:** `server/models/MergeRequest.js`, `server/services/mergeRequestService.js`, `server/utils/mergeEngine.js`, `client/src/components/MergeRequestPanel.jsx`
- **How the 3-Way Merge Engine works:**
  1. Traces `parentVersionId` (and merge `secondParentVersionId`) chains to compute the **Lowest Common Ancestor (LCA)** (`baseVersion`) between `sourceBranch` HEAD and `targetBranch` HEAD.
  2. Computes base-indexed edit hunks for both `base -> source` and `base -> target` via `Diff.diffArrays()`.
  3. **Clean Auto-Merge:** Edits to non-overlapping regions or identical concurrent edits are merged automatically.
  4. **Conflict Detection:** Overlapping edits or concurrent insertions at the exact same base line position are isolated into structured conflict hunks and formatted with standard markers (`<<<<<<< source`, `=======`, `>>>>>>> target`).
  5. **Interactive Conflict Resolution UI:** If conflicts exist (`409 Conflict` on auto-merge), `MergeRequestPanel` displays each conflict block side-by-side (`Incoming` vs `Current`) with one-click resolution buttons (**Accept Incoming**, **Accept Current**, **Accept Both**) plus a live **Final Resolved Document Editor**. Backend validation (`hasConflictMarkers()`) blocks merging until all conflict markers are removed.
  6. **Merge Commit:** Upon merge, a new version is created on `targetBranch` storing full `mergeMetadata` (`mergeRequestId`, `sourceBranch`, `targetBranch`, `mergedFromVersionId`, `secondParentVersionId`) without losing any prior history.

### Feature 7: Formal Multi-Stage Document Approval Lifecycle
- **Files:** `server/services/workflowService.js`, `server/controllers/workflowController.js`, `client/src/components/WorkflowBanner.jsx`
- **How it works:** Enforces a strict role-guarded finite state machine on every document (`workflowStatus`), recording every transition with actor, timestamp, version snapshot, and note in `workflowHistory`:

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Submitted : Editor / Owner
    Submitted --> Under_Review : Approver / Owner
    Submitted --> Draft : Editor (Withdraw)
    Under_Review --> Approved : Approver / Owner
    Under_Review --> Revision_Required : Approver / Owner
    Under_Review --> Rejected : Approver / Owner
    Revision_Required --> Submitted : Editor
    Revision_Required --> Draft : Editor
    Rejected --> Draft : Editor
    Rejected --> Submitted : Editor
    Approved --> Published : Approver / Owner
    Approved --> Revision_Required : Approver / Owner
    Published --> Draft : Owner (New Cycle)
```

### Feature 8: Review Discussions & Inline Comments
- **Files:** `server/models/Comment.js`, `server/controllers/commentController.js`, `client/src/components/CommentsPanel.jsx`
- **How it works:** Stakeholders can post document-wide or line-anchored (`lineNumber`) comments, attach comments to Merge Request review decisions, and mark threads **Resolved / Reopen** (restricted to comment author, document owner, or admin). Comments propagate live via Socket.IO (`doc:comment-added`, `doc:comment-updated`).

### Feature 9: Socket.IO Real-Time Collaboration & Persistent Notifications
- **Files:** `server/services/socketService.js`, `server/services/notificationService.js`, `server/models/Notification.js`, `client/src/context/SocketContext.jsx`, `client/src/components/NotificationsMenu.jsx`
- **How it works:**
  - Socket connections authenticate via JWT handshake middleware (`io.use(...)`).
  - Authenticated users join personal room `user:<userId>` to receive persisted notifications immediately for new commits, comments, MR events, approval transitions, and access requests.
  - Opening a document joins `doc:<documentId>`, broadcasting active **Live Presence** (`online` badge + active branch per user) and auto-refreshing document state when collaborators commit or advance workflow stages.

### Feature 10: Workspace Analytics & Multi-Facet Search Filtering
- **Files:** `server/controllers/analyticsController.js`, `client/src/pages/AnalyticsPage.jsx`, `client/src/pages/DashboardPage.jsx`
- **How it works:**
  - `/analytics` aggregates cross-document KPIs (Total Documents, Versions, Branches, Open/Merged MRs, Published count, Comments), a **7-Day Activity Bar Chart**, **Approval Lifecycle Distribution**, **Role Footprint**, **Top Tags**, and a clickable **Recent Audit Feed**.
  - Dashboard search supports server + client filtering by **title/description/tags**, **Workflow Stage**, **User Role (`owner`, `editor`, `approver`, `viewer`)**, and **Tag**.

### Feature 11: Chrome Extension (Manifest V3)
- **Files:** `extension/manifest.json`, `extension/background.js`, `extension/popup.js`, `extension/options.js`
- **How it works:** Allows signing in with JWT, browsing accessible documents (`/documents/my`) with live workflow badges, uploading new documents (`.txt`, `.md`, `.pdf`, `.doc`, `.docx`), committing text/markdown updates directly from the popup, jumping directly to `/document/:id`, and polling unread notifications every minute via `chrome.alarms` to update the extension toolbar badge.

### Feature 12: Immutable Audit Log & Docker Deployment
- **Files:** `server/services/auditService.js`, `server/Dockerfile`, `client/Dockerfile`, `client/nginx.conf`, `docker-compose.yml`
- **How it works:** Every critical mutation is recorded in `AuditLog`. Docker multi-stage builds package the React app behind Nginx (proxying `/api/` and WebSocket `/socket.io/` upgrades) alongside the Node.js API container.

---

## 6. REST API & Socket.IO Reference

### Key REST Endpoints (`/api`)

| Group | Method & Path | Access Level | Description |
|---|---|---|---|
| **Auth** | `POST /auth/register`, `POST /auth/login` | Public (Rate-limited) | Register / login and issue JWT |
| **Auth** | `GET /auth/me`, `GET /auth/users?q=` | Authenticated | Current profile / search users for ACL |
| **Docs** | `POST /documents`, `POST /documents/upload` | Authenticated | Create text doc or upload file + v1 |
| **Docs** | `GET /documents/my?search=&status=&tag=&role=` | Authenticated | Filter user's documents |
| **Docs** | `GET /documents/public`, `GET /documents/analytics` | Authenticated | Community docs & workspace analytics |
| **Docs** | `GET /documents/:id`, `PATCH /documents/:id` | Viewer / Owner | Fetch doc+branches / update metadata |
| **ACL** | `POST /documents/:id/access` | Owner | Assign editors, approvers, viewers |
| **ACL** | `POST /documents/:id/request-access`, `.../approve`, `.../reject` | Authenticated / Owner | Request & approve document access |
| **Versions** | `POST /documents/:id/version`, `GET /documents/:id/versions?branch=` | Editor / Viewer | Commit version on branch / list history |
| **Versions** | `GET /versions/diff?version1=&version2=` | Viewer | Line-by-line diff |
| **Versions** | `POST /versions/:id/rollback`, `POST /versions/:id/approve` | Editor / Approver | Non-destructive rollback / approve version |
| **Branches** | `GET/POST /documents/:id/branches`, `GET/DELETE .../branches/:branchName` | Viewer / Editor | List, create, inspect, delete branches |
| **Merge Req** | `GET/POST /documents/:id/merge-requests` | Viewer / Editor | List & create Merge Requests |
| **Merge Req** | `GET /documents/:id/merge-requests/:mrId` | Viewer | Live 3-way merge preview & conflict check |
| **Merge Req** | `POST .../review`, `POST .../merge`, `POST .../close` | Approver/Reviewer / Editor | Review, auto/manual merge, close MR |
| **Workflow** | `GET /documents/:id/workflow`, `POST .../workflow/transition` | Viewer / Role-guarded | Inspect stage / transition approval state |
| **Comments** | `GET/POST /documents/:id/comments`, `PATCH .../resolve` | Viewer / Author+Owner | Discussion & inline comments |
| **Notify** | `GET /notifications`, `POST /notifications/:id/read`, `.../read-all` | Authenticated | Notification inbox & read tracking |

### Core End-to-End Branching & Merge Sequence

```mermaid
sequenceDiagram
    actor E as Editor
    actor A as Approver
    participant UI as React Client
    participant API as Express API + Services
    participant M3 as 3-Way Merge Engine
    participant DB as MongoDB Atlas
    participant IO as Socket.IO

    E->>UI: Create branch "feature-x" & commit v3
    UI->>API: POST /documents/:id/version (branch: feature-x)
    API->>DB: Save v3 & advance feature-x HEAD
    API->>IO: Emit doc:version-created & notification:new

    E->>UI: Open Merge Request (feature-x -> main)
    UI->>API: POST /documents/:id/merge-requests
    API->>M3: threeWayMerge(LCA base, source, target)
    M3-->>API: Conflict status & preview
    API->>DB: Save MergeRequest #1

    A->>UI: Review MR & Approve
    UI->>API: POST .../merge-requests/:mrId/review
    E->>UI: Resolve any conflicts & Merge MR
    UI->>API: POST .../merge-requests/:mrId/merge
    API->>M3: Verify zero unresolved conflict markers
    API->>DB: Create merge Version on main & mark MR merged
    API->>IO: Notify stakeholders & broadcast refresh
```

---

## 7. Setup, Execution & Verification Results

### Running Locally
1. Configure `server/.env` (using `server/.env.example`) with `MONGO_URI` and `JWT_SECRET`.
2. Verify MongoDB Atlas connectivity: `npm --prefix server run test:db`
3. Seed test users (optional): `npm --prefix server run seed`
4. Run Backend (`port 5000`): `npm --prefix server run dev`
5. Run Frontend (`port 5173`): `npm --prefix client run dev`
6. Or launch via Docker Compose (`port 8080` & `5000`): `docker compose up --build`

### Verified Automated Test & Build Results (Final Build)
- **Backend Automated Tests (`npm --prefix server test`):**
  - `tests/api.test.js` – Auth, Document Creation, Strict RBAC ACL enforcement, Versioning, Diff, Rollback, Version Approval, Audit Trail: **PASS**
  - `tests/branch.test.js` – Auto `main` branch, Branch RBAC, Branch isolation, History filtering, Default branch delete guard: **PASS**
  - `tests/mergeRequest.test.js` – 3-Way Merge Engine unit tests, Auto-merge, Conflict detection (`409`), Unresolved marker rejection (`400`), Resolved merge commit, 7-stage Approval Lifecycle transitions, Comments, Notifications, Tag/Status Search & Analytics: **PASS**
  - **Total:** **3 test suites passed, 34 tests passed, 0 failed**
- **Frontend Production Build (`npm --prefix client run build`):**
  - **Vite v8.0.7 build:** `1664 modules transformed`, compiled cleanly in **1.05s** with **0 errors**.

---

## 8. Viva Preparation: Common Questions & Clear Answers

1. **How is OfficeGit different from Google Docs or standard Git?**
   Google Docs uses continuous OT/CRDT editing without formal commit/branch/merge governance; raw Git only works on source repositories for developers. OfficeGit brings Git's branch isolation, line diffing, 3-way merge conflict resolution, and audit trails to uploaded `.pdf`/`.docx`/`.doc`/`.txt`/`.md` text alongside enterprise approval workflows.
2. **How does your 3-way merge algorithm detect conflicts?**
   We first find the Lowest Common Ancestor (LCA) commit by walking `parentVersionId` pointers from both branch heads. Using `Diff.diffArrays()` against the LCA `base`, we extract line-range edit operations for `source` and `target`. Disjoint or identical edits merge automatically; overlapping edits or concurrent insertions at the exact same position emit conflict chunks (`<<<<<<<`, `=======`, `>>>>>>>`) for interactive resolution.
3. **Why is rollback non-destructive?**
   Rewriting or deleting prior commits destroys audit compliance. Rolling back creates a new forward version copying the target version's content, keeping `AuditLog` and version history 100% intact.
4. **How did you fix document RBAC security?**
   Previously a global role like `editor` could bypass document-level checks. In `server/middlewares/auth.js`, `hasUserAccess()` strictly checks per-document `accessControl` lists (`owner`, `editors`, `approvers`, `viewers`) and `visibility`, protecting both `/api/documents` and `/api/versions` routes.
