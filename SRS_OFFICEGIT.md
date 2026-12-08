# Software Requirements Specification (SRS)
## For
# OfficeGit – Git-Inspired Version-Controlled Document Management and Collaboration System
### Version 1.0

**Prepared By:**
- **Lakshya Jain (TCA2309120)** – Backend, Database, Version Control & Security Lead
- **Manan Jain (TCA2309123)** – Frontend, UI/UX, Real-Time Integration & QA Lead

**Academic Program:** B.Tech Computer Science & Engineering (Final Year Project)  
**Date:** December 2026

---

## Table of Contents

1. [Introduction](#1-introduction)
   - 1.1 Purpose
   - 1.2 Scope of the Work
   - 1.3 Definitions, Acronyms, and Abbreviations
   - 1.4 References
2. [Overall Description](#2-overall-description)
   - 2.1 Product Perspective
   - 2.2 Product Functions
   - 2.3 User Characteristics
   - 2.4 Constraints
   - 2.5 Assumptions and Dependencies
3. [Specific Requirements](#3-specific-requirements)
   - 3.1 External Interfaces
   - 3.2 Functions
   - 3.3 Performance Requirements
   - 3.4 Logical Database Requirements
   - 3.5 Design Constraints
   - 3.6 Standards Compliance
   - 3.7 Software System Attributes

---

## 1. Introduction

**OfficeGit** is a web-based, Git-inspired version-controlled document management and collaboration system. It enables teams, students, and organizations to create or upload documents, track immutable version history, compare line-by-line diffs, isolate parallel work on branches, propose and review merge requests, detect and resolve three-way text merge conflicts, enforce multi-stage approval workflows, and maintain a complete audit trail.

### 1.1 Purpose
This Software Requirements Specification (SRS) serves as a complete, high-level and detailed functional/non-functional specification for **OfficeGit (Version 1.0)**. It is intended for project evaluators, developers, testers, and academic reviewers to verify system behavior, security boundaries, database design, and user interfaces.

### 1.2 Scope of the Work
OfficeGit is designed to bring software-engineering version control principles to everyday text and office documents (`.txt`, `.md`, `.pdf`, `.doc`, `.docx`). The scope includes:
- Secure user registration, login, and JWT-based authentication.
- Document creation (plain text/markdown) and multi-format file upload with server-side text extraction.
- Immutable linear and branched version history with commit messages, line-by-line diffs, and non-destructive rollbacks.
- Git-style branching (`main` default branch + isolated feature branches), Merge Requests (MRs), and deterministic 3-way text merge with interactive conflict resolution.
- Formal 7-stage document approval lifecycle (`Draft` → `Submitted` → `Under Review` → `Approved` / `Rejected` / `Revision Required` → `Published`).
- Per-document Role-Based Access Control (RBAC) with Owner, Editor, Approver, Viewer, and Admin roles, plus Access Request workflows.
- Inline/general review comments, real-time Socket.IO notifications and live presence, workspace analytics, and a Manifest V3 Chrome Extension.

*Out of Scope:* Binary layout-preserving editing/merging of `.docx`/`.pdf` formatting (OfficeGit merges extracted UTF-8 text) and character-level CRDT simultaneous typing like Google Docs.

### 1.3 Definitions, Acronyms, and Abbreviations
- **API:** Application Programming Interface
- **ACL:** Access Control List
- **JWT:** JSON Web Token
- **LCA:** Lowest Common Ancestor (common base version used in 3-way merge)
- **MR:** Merge Request
- **ODM:** Object Data Modeling (Mongoose)
- **RBAC:** Role-Based Access Control
- **SPA:** Single-Page Application
- **SRS:** Software Requirements Specification
- **WS / Socket.IO:** WebSocket real-time communication channel

### 1.4 References
- [MASTER_IMPLEMENTATION_PLAN.md](file:///d:/timepass/project%20p1/Document-Management-System-main/MASTER_IMPLEMENTATION_PLAN.md) – Multi-phase project roadmap and milestone deliverables.
- [PROJECT_REPORT_AND_FEATURES_GUIDE.md](file:///d:/timepass/project%20p1/Document-Management-System-main/PROJECT_REPORT_AND_FEATURES_GUIDE.md) – Complete architecture, database, API, and feature documentation.
- [WORK_LOG.md](file:///d:/timepass/project%20p1/Document-Management-System-main/WORK_LOG.md) – Chronological implementation and verification log.
- IEEE Std 830-1998 – IEEE Recommended Practice for Software Requirements Specifications.

---

## 2. Overall Description

### 2.1 Product Perspective
OfficeGit is a standalone full-stack MERN + Socket.IO application consisting of three integrated client/server modules:
1. **Web Client (`client/`):** React 19 + Vite + Tailwind CSS SPA communicating with the backend over REST (`/api/*`) and WebSockets (`/socket.io/*`).
2. **Backend Server (`server/`):** Node.js + Express REST API + Socket.IO server connected to MongoDB Atlas via Mongoose ODM.
3. **Browser Companion (`extension/`):** Chrome Extension (Manifest V3) for quick document browsing, uploads, and unread notification badge polling.

### 2.2 Product Functions
The core functions of OfficeGit are:
- **User & Access Management:** Registration, login, JWT session handling, and per-document ACL assignment (`owner`, `editors`, `approvers`, `viewers`) plus public/private visibility.
- **Document Ingestion & Versioning:** Create text documents or upload `.txt`, `.md`, `.pdf`, `.doc`, `.docx` files; commit new versions with messages; view line-by-line diffs; perform non-destructive rollbacks.
- **Branching & 3-Way Merging:** Create/switch/delete branches; open Merge Requests; compute LCA 3-way merges; detect and interactively resolve overlapping conflicts.
- **Governance & Collaboration:** 7-stage approval workflow, version approval, inline/general review comments, persistent + real-time Socket.IO notifications, live document presence, and immutable audit logging.
- **Analytics & Discovery:** Workspace KPIs, 7-day activity chart, workflow distribution, tag/role/status search filters, and public Explore feed.

### 2.3 User Characteristics
There are 5 user roles in OfficeGit:
- **Administrator (`admin`):** Global system role with full access across documents and user management.
- **Document Owner (`owner`):** Creator/owner of a specific document. Can edit, branch, merge, approve, delete non-default branches, transition published documents back to Draft, manage ACLs, approve/reject access requests, and edit document metadata (title, description, tags, visibility).
- **Editor (`editor`):** Assigned per document. Can edit content, commit new versions, create/delete their own feature branches, open/execute Merge Requests, submit documents for review, and post comments.
- **Approver (`approver`):** Assigned per document. Can review Merge Requests (`approved` / `changes_requested`), approve individual versions, and transition documents through `Under Review` → `Approved` / `Rejected` / `Revision Required` → `Published`.
- **Viewer (`viewer`):** Assigned per document (or any authenticated user viewing a `public` document). Can read document content, view version history, compare diffs, post comments, and request elevated access.

### 2.4 Constraints
- Uploaded files are capped at 10 MB (`MAX_FILE_SIZE`) and restricted to `.txt`, `.md`, `.pdf`, `.doc`, `.docx`.
- Version content is stored as UTF-8 text (1 MB max per version document in MongoDB).
- Environment secrets (`MONGO_URI`, `JWT_SECRET`) must reside in `.env` and never be committed to Git.
- Auth endpoints are rate-limited to 100 requests per 15 minutes per IP.

### 2.5 Assumptions and Dependencies
- Users access the web application via a modern JavaScript-enabled browser (Chrome, Edge, Firefox).
- Production persistence depends on an active MongoDB Atlas cluster; automated tests use `mongodb-memory-server` for isolated execution.
- Docker deployment depends on Docker Engine / Docker Compose with Nginx reverse-proxying `/api/` and `/socket.io/`.

---

## 3. Specific Requirements

### 3.1 External Interfaces
OfficeGit provides a clean, responsive top navigation bar (`Navbar`) and dedicated pages:
- **Login / Register (`/login`):** Authentication form for signing in or creating an account.
- **Dashboard (`/`):** Displays summary KPI cards, search bar, Stage/Role/Tag filters, **New Document** modal, **Upload** modal, and **Owned by Me** / **Shared with Me** document grids.
- **Explore (`/explore`):** Displays all `public` documents with search and sort (*Most Recent*, *Most Contributors*).
- **Analytics (`/analytics`):** Displays workspace KPIs, 7-day activity bar chart, approval lifecycle distribution, role footprint, top tags, and recent audit events.
- **Document Workspace (`/document/:id`):** Features header breadcrumb, **Branch Dropdown**, **Live Online Presence** badge, **Workflow Banner**, **Version History Sidebar** (with branch filter), and 4 main tabs: **Content**, **Merge Requests**, **Comments**, and **Audit Log**.
- **Version Comparison (`/diff`):** Side-by-side/unified line-by-line diff view between any two selected versions.
- **Notifications Menu (Navbar Bell):** Two-tab dropdown for **Activity** notifications and pending **Access Requests**.

---

### 3.2 Functions

#### Auth 1.0 Register & Login
- **Input:** Username, email, password, and optional role (for registration); email and password (for login).
- **Action:** Backend validates input (`express-validator`), hashes password with `bcryptjs` (cost 12) on registration or verifies hash on login, and signs a JWT.
- **Output:** Returns `{ token, user }` and redirects user to Dashboard (`/`).
- **Notes:** Protected by `express-rate-limit` (100 req / 15 min).
- **Priority:** High

#### Document 1.0 Create or Upload Document
- **Input:** Title, description, tags, visibility (`private` / `public`), and either text content or a `.txt`/`.md`/`.pdf`/`.doc`/`.docx` file.
- **Action:** Server extracts text (via `pdf-parse`, `mammoth`, or `word-extractor` if uploaded), creates `Document` in `Draft` stage, creates `Version` v1, and auto-provisions the default `main` branch.
- **Output:** Returns `201 Created` with `{ document, version }`; document appears on Dashboard.
- **Notes:** Empty or unreadable files return `400 Bad Request`.
- **Priority:** High

#### Version 1.0 Commit New Version
- **Input:** Updated document content, required commit message, and active branch name.
- **Action:** Server verifies `editor` ACL, checks that content differs from the branch's current HEAD (`409` if identical), creates a new `Version` linked to `parentVersionId`, advances branch `headVersionId`, logs `EDIT` in `AuditLog`, and emits Socket.IO notifications.
- **Output:** Returns `201 Created` with `{ version }` and updates Version Timeline.
- **Notes:** Default `main` branch commits also update `document.currentVersionId`.
- **Priority:** High

#### Version 1.1 Compare Versions (Diff) & Non-Destructive Rollback
- **Input:** Two version IDs (`version1`, `version2`) for diff; target `versionId` for rollback.
- **Action:** `computeDiff()` calculates line-by-line `added`, `removed`, and `unchanged` hunks. Rollback (`POST /api/versions/:id/rollback`) creates a *new* version with the target version's content on the active branch and logs `ROLLBACK`.
- **Output:** DiffPage renders color-coded additions/deletions; rollback adds a new version without deleting history.
- **Notes:** Prevents rolling back to the current HEAD (`409 Conflict`).
- **Priority:** High

#### Branch 1.0 Create, Switch & Delete Branches
- **Input:** New branch name and optional `fromVersionId`.
- **Action:** Server validates branch name uniqueness per document, creates `Branch` pointing to `baseVersionId` and `headVersionId`, and logs `BRANCH_CREATE`. Switching branches loads that branch's HEAD content. Deleting removes non-default branches (`main` cannot be deleted).
- **Output:** Returns `201 Created` for new branch; timeline can filter by **All Commits** or **Current Branch only**.
- **Notes:** Reserved names (`diff`, `api`, `new`) are rejected.
- **Priority:** High

#### Merge 1.0 Create & Review Merge Request
- **Input:** Title, description, `sourceBranch`, `targetBranch`, and optional reviewers; review decision (`approved`, `changes_requested`, `commented`) + comment.
- **Action:** Server locates the Lowest Common Ancestor (LCA) version, runs `threeWayMerge()`, stores conflict status (`hasConflicts`, `conflictCount`), and notifies reviewers. Approvers/owners/reviewers submit decisions.
- **Output:** Returns `201 Created` with Merge Request `#mrNumber` and live 3-way preview.
- **Notes:** Duplicate open MRs for the same branch pair are blocked (`409`).
- **Priority:** High

#### Merge 1.1 Execute 3-Way Merge & Conflict Resolution
- **Input:** MR ID, optional `resolvedContent` (if conflicts exist), and commit message.
- **Action:** If no conflicts exist, server auto-merges cleanly. If conflicts exist and no `resolvedContent` is supplied, server returns `409 Conflict` with structured conflict chunks. When `resolvedContent` is submitted, `hasConflictMarkers()` verifies zero `<<<<<<<`/`=======`/`>>>>>>>` markers remain, then creates a new merge `Version` on `targetBranch` with `mergeMetadata` and marks MR `merged`.
- **Output:** Returns `200 OK` with `{ mergeRequest, mergedVersion }`.
- **Notes:** Preserves full dual-parent history.
- **Priority:** High

#### Workflow 1.0 Multi-Stage Approval Lifecycle
- **Input:** Target workflow status (`Submitted`, `Under Review`, `Approved`, `Rejected`, `Revision Required`, `Published`, `Draft`) and optional comment.
- **Action:** `workflowService` validates the transition against the current `workflowStatus` and caller's document role (`editor`, `approver`, or `owner`), updates `workflowStatus` and `workflowHistory`, marks version approved on `Approved`/`Published`, logs `WORKFLOW_TRANSITION`, and broadcasts Socket.IO updates.
- **Output:** Returns updated `workflowStatus`, `workflowHistory`, and `allowedNextStates`.
- **Notes:** Enforces strict separation between Editors (submit) and Approvers (approve/publish).
- **Priority:** High

#### Collaboration 1.0 Comments, Notifications & Live Presence
- **Input:** Comment body + optional `lineNumber`; Socket.IO JWT connection.
- **Action:** Comments are saved to MongoDB and broadcast via `doc:comment-added`. Socket.IO rooms (`user:<id>`, `doc:<id>`) deliver real-time `notification:new` alerts and `doc:presence` active viewer lists.
- **Output:** Live toast notifications, unread badge updates, and online collaborator indicator.
- **Notes:** Comment resolution is restricted to comment author, document owner, or admin.
- **Priority:** Medium

#### Analytics 1.0 Workspace Analytics & Search Filtering
- **Input:** Optional query filters (`search`, `status`, `role`, `tag`) on `/documents/my`; request to `/documents/analytics`.
- **Action:** Server aggregates document counts, versions, branches, MR states, 7-day audit activity, workflow distribution, role footprint, and top tags.
- **Output:** Renders KPI cards, 7-day bar chart, and progress bars on `/analytics`.
- **Notes:** Scoped strictly to documents the authenticated user can access.
- **Priority:** Medium

---

### 3.3 Performance Requirements
- REST API responses for standard CRUD and diff operations should complete within `< 500 ms` under normal load on local/Atlas connections.
- Production frontend bundle built with Vite must remain optimized (current verified build: `1.05s`, `0` errors).
- Socket.IO presence and notification delivery should occur in near real time (`< 1 s` after event emission).
- File uploads are buffered in memory with a strict 10 MB ceiling to prevent memory exhaustion.

### 3.4 Logical Database Requirements
MongoDB Atlas collections (via Mongoose ODM) include:
- **`users`**: `username`, `email`, `password` (hashed), `role`
- **`documents`**: `title`, `description`, `tags`, `createdBy`, `defaultBranch`, `currentVersionId`, `versions`, `accessControl`, `fileType`, `visibility`, `workflowStatus`, `publishedVersionId`, `workflowHistory`
- **`versions`**: `documentId`, `versionNumber`, `content`, `author`, `parentVersionId`, `branchName`, `message`, `isApproved`, `mergeMetadata`
- **`branches`**: `name`, `documentId`, `baseVersionId`, `headVersionId`, `createdBy`, `isDefault`
- **`mergerequests`**: `documentId`, `mrNumber`, `title`, `description`, `sourceBranch`, `targetBranch`, `baseVersionId`, `sourceVersionId`, `targetVersionId`, `createdBy`, `reviewers`, `status`, `hasConflicts`, `conflictCount`, `mergedBy`, `mergedVersionId`, `decisions`
- **`comments`**: `documentId`, `mergeRequestId`, `versionId`, `author`, `body`, `lineNumber`, `commentType`, `resolved`
- **`accessrequests`**: `documentId`, `userId`, `requestedRole`, `status`
- **`auditlogs`**: `documentId`, `action`, `performedBy`, `metadata`
- **`notifications`**: `recipient`, `actor`, `documentId`, `type`, `title`, `message`, `link`, `read`

### 3.5 Design Constraints
- Must use the React + Node.js/Express + MongoDB + Socket.IO stack.
- Must never expose `.env` credentials or bypass per-document RBAC checks.
- Must preserve all existing version history on rollback and merge operations.

### 3.6 Standards Compliance
- RESTful JSON API conventions with standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`).
- IEEE 830 SRS structure for requirements documentation.
- Chrome Extension Manifest V3 specification.

### 3.7 Software System Attributes
- **Security:** Helmet HTTP headers, CORS origin allowlist, `bcryptjs` password hashing, JWT authentication, `express-rate-limit`, `express-validator`, and strict per-document RBAC.
- **Reliability:** Non-destructive version history, duplicate-commit guards, and automated Jest + Supertest regression suite (**3 suites, 34 tests passing**).
- **Maintainability:** Modular MVC + Service-layer architecture (`routes` → `controllers` → `services` → `models`).
- **Portability:** Containerized via `server/Dockerfile`, `client/Dockerfile` (Nginx), and `docker-compose.yml`.
