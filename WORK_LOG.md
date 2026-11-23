# OfficeGit: Official Work & Implementation Log

This document records every modification, milestone progress, test verification, and architectural decision made during the project. It serves as the official project tracking record for Lakshya Jain and Manan Jain.

---

## Log Entries

### [2026-11-23] Entry 01: Initial Codebase Audit & Architectural Master Plan
- **Author:** Senior Architect & Engineering Mentor (Antigravity)
- **Contributors:** Lakshya Jain (Backend Lead), Manan Jain (Frontend Lead)
- **Tasks Completed:**
  1. Conducted complete audit of root, `server/`, `client/`, and `extension/` files.
  2. Verified existing features: Auth, Text extraction (.pdf, .docx, .doc, .txt, .md), Versioning, Diff, Rollback, Access Requests, and Audit logging.
  3. Identified critical security vulnerabilities:
     - Global role bypass in `server/middlewares/auth.js` (`userRole === 'editor'`).
     - Missing permission checks on version routes (`/rollback`, `/approve`, `/:id`, `/diff`).
     - Missing `.gitignore` in root and exposed credentials in `server/.env`.
     - Non-existent DNS record for configured MongoDB Atlas cluster (`querySrv ENOTFOUND`).
  4. Authored `MASTER_IMPLEMENTATION_PLAN.md` covering all 4 phases and milestones.
  5. Initialized `WORK_LOG.md` as the permanent record file.
- **Status:** Complete.

---

### [2026-11-23] Entry 02: Environment Protection & Atlas Diagnostic Setup
- **Author:** Lakshya Jain & Engineering Mentor
- **Files Modified:**
  - `server/.gitignore`: Created to prevent `.env` and `node_modules` commits.
  - `.gitignore`: Configured at repository root.
  - `server/.env.example`: Provided with secure placeholders and configuration instructions.
  - `client/.env.example`: Provided with frontend API configuration options.
  - `server/test-db.js`: Created dedicated diagnostic tool to test MongoDB Atlas connections with detailed error diagnosis.
  - `server/package.json`: Added `"test:db": "node test-db.js"`.
- **Status:** Complete.

---

### [2026-11-23] Entry 03: Security & Access Control (RBAC) Hardening (Milestones 1.2 & 1.3)
- **Author:** Lakshya Jain (Backend), Manan Jain (Frontend), Engineering Mentor
- **Files Modified:**
  - `server/middlewares/auth.js`:
    - Implemented `hasUserAccess(doc, user, accessLevel)` helper to enforce that global user roles do NOT bypass document-level ACLs.
    - Updated `checkDocumentAccess` to strictly verify document ownership, editors, viewers, or approvers.
    - Implemented `checkVersionAccess` to resolve parent documents and guard single-version routes and diff routes.
  - `server/routes/versions.js`:
    - Protected `POST /:id/rollback` with `checkVersionAccess('editor')`.
    - Protected `POST /:id/approve` with `checkVersionAccess('approver')`.
    - Protected `GET /:id` with `checkVersionAccess('viewer')`.
    - Protected `GET /diff` with `checkVersionAccess('viewer')`.
  - `client/src/pages/DocumentPage.jsx`:
    - Synchronized client-side permission flags (`isEditor`, `isApprover`) so that global roles no longer grant unwarranted edit/approve privileges on unassigned documents.
  - `server/server.js`:
    - Guarded `start()` listener to prevent port binding conflicts in test environments.
  - `server/config/db.js`:
    - Added clean test environment branch to use `mongodb-memory-server` without abruptly exiting processes.
  - `client/`:
    - Installed client dependencies (`npm --prefix client install`).
    - Verified production build: `vite build` completed in 2.85s with 0 errors.
  - `server/tests/api.test.js`:
    - Implemented comprehensive 17-test integration suite covering Auth, Document Creation, Strict RBAC, Version Creation, Diff calculation, Non-destructive Rollback, and Approval workflow.
- **Verification Results:**
  - `npm --prefix server test`: **17 passed, 17 total (3.7s)**.
  - `npm --prefix client run build`: **0 errors (2.85s)**.
- **Status:** Complete.

---

### [2026-11-23] Entry 04: MongoDB Atlas Live Connection & Database Seeding
- **Author:** Lakshya Jain, Manan Jain, Engineering Mentor
- **Tasks Completed:**
  1. Whitelisted `0.0.0.0/0` (Allow Access From Anywhere) in MongoDB Atlas Network Access.
  2. Verified live connection handshake to `mananjain24.0xllmhz.mongodb.net/officegit` (Latency: ~1028ms).
  3. Ran database seeder (`npm --prefix server run seed`).
  4. Successfully populated core test accounts:
     - Admin: `admin@officegit.com`
     - Editor: `editor@officegit.com`
     - Viewer: `viewer@officegit.com`
     - Approver: `approver@officegit.com`
- **Verification Results:**
  - `npm --prefix server run test:db`: **SUCCESS (Exit Code 0)**.
  - `npm --prefix server run seed`: **SUCCESS (Exit Code 0)**.
- **Status:** Complete.

---

### [2026-11-23] Entry 05: Phase 2 – Milestone 2.1: Git Branching Engine Implementation
- **Author:** Lakshya Jain (Backend/DB Lead), Manan Jain (Frontend/UI Lead), Engineering Mentor
- **Tasks Completed:**
  1. **Branch Schema Architecture:**
     - Created `server/models/Branch.js` with `name`, `documentId`, `baseVersionId`, `headVersionId`, `createdBy`, `isDefault`.
     - Added compound unique index `{ documentId: 1, name: 1 }` to enforce branch name uniqueness per document.
     - Added `defaultBranch: { type: String, default: 'main' }` to `server/models/Document.js`.
     - Added `BRANCH_CREATE` and `BRANCH_DELETE` actions to `server/models/AuditLog.js`.
  2. **Branch Domain Services & Controller:**
     - Created `server/services/branchService.js` handling `ensureDefaultBranch`, `createBranch`, `listBranches`, `getBranch`, and `deleteBranch`.
     - Created `server/controllers/branchController.js` and registered routes in `server/routes/documents.js`:
       - `GET /api/documents/:id/branches` (viewer)
       - `POST /api/documents/:id/branches` (editor)
       - `GET /api/documents/:id/branches/:branchName` (viewer)
       - `DELETE /api/documents/:id/branches/:branchName` (editor/owner)
  3. **Branch-Aware Versioning & Immutability:**
     - Updated `createInitialVersion` in `server/services/versionService.js` to auto-provision default `main` branch.
     - Updated `createVersion` to validate duplicate content against active branch HEAD, link `parentVersionId`, advance branch `headVersionId`, and update document `currentVersionId` when committing on the default branch.
     - Updated `getVersions` in `server/controllers/documentController.js` to support branch-isolated history filtering via `?branch=<name>`.
     - Updated `rollbackToVersion` to support targeted branch rollbacks.
  4. **Frontend Branch Management UI:**
     - Updated `client/src/context/DocumentContext.jsx` with branch state management (`branches`, `currentBranch`, `fetchBranches`, `createBranch`).
     - Built `client/src/components/BranchDropdown.jsx`: Git-styled branch selector with search filter and "+ Create new branch" trigger.
     - Built `client/src/components/NewBranchModal.jsx`: Modal to create divergent branches from any commit.
     - Updated `client/src/components/VersionTimeline.jsx`: Added branch indicator badge on version cards.
     - Updated `client/src/pages/DocumentPage.jsx`:
       - Integrated BranchDropdown in document header bar.
       - Added commit target badge in editor controls.
       - Added timeline filter pills: "All Commits" vs "Current Branch only".
  5. **Automated Integration Test Suite:**
     - Created `server/tests/branch.test.js` covering:
       - Auto-provisioning of `main` branch on document creation.
       - RBAC prevention of unauthorized branch creation.
       - Non-divergent branch creation and duplicate prevention.
       - Branch isolation: commits on `feature-ui` advance only `feature-ui` HEAD while `main` remains unchanged.
       - Independent commits on `main`.
       - Branch-filtered version history queries (`?branch=feature-ui` vs `?branch=main`).
       - Prevention of deleting default branch.
       - Safe deletion of feature branches.
- **Verification Results:**
  - `npm --prefix server test`: **2 test suites passed, 26 passed, 26 total (6.48s)**.
  - `npm --prefix client run build`: **0 errors, built in 874ms**.
- **Status:** Complete.

---

### [2026-11-23] Entry 06: Local Git Repository Initialization & Initial Commit
- **Author:** Manan Jain, Lakshya Jain, Engineering Mentor
- **Tasks Completed:**
  1. Initialized local Git repository on `main` branch (`git init -b main`).
  2. Verified `.gitignore` rules:
     - Confirmed that `.env` files (both `server/.env` and `client/.env`) are strictly ignored.
     - Confirmed all `node_modules/` folders and build artifacts are excluded.
  3. Created root initial commit (`c3a96be`):
     - 83 files, 18,125 insertions.
     - Staged clean source tree, master implementation plan, work log, test suites, and models.
  4. Prepared repository for remote linking (`git remote add origin <url>`).
- **Status:** Complete (Ready to push to GitHub remote).
