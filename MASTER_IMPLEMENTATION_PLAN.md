# OfficeGit: Master Implementation Plan

**Project Title:** OfficeGit – Git-Inspired Version-Controlled Document Management and Collaboration System  
**Academic Degree:** B.Tech Computer Science & Engineering (Final Year Project)  
**Project Team:**
- **Lakshya Jain (TCA2309120):** Backend, Database, Version Control & Security Lead
- **Manan Jain (TCA2309123):** Frontend, UI/UX, Real-Time Integration & Quality Assurance Lead
**Status:** Living Document – Single Source of Truth throughout Project Execution

---

## 1. Multi-Phase Roadmap Overview

```
Phase 1: Foundation, Security, Environment & Core Stability
  ├── M1.1: Environment, Git Protection & MongoDB Atlas Connectivity Setup
  ├── M1.2: Backend Security, RBAC & Version Route Hardening
  ├── M1.3: Client Dependencies, Build Verification & UI Sync
  ├── M1.4: Automated Test Harness (Jest & Supertest)
  └── M1.5: Core Academic Documentation & Phase 1 Diagrams

Phase 2: Git Version Control Engine (Branching, Merge Requests & 3-Way Merge)
  ├── M2.1: Branch Model, API & Branch Switching
  ├── M2.2: Merge Request Engine & Review Discussions
  ├── M2.3: Safe 3-Way Text Merge & Conflict Resolution UI
  └── M2.4: Formal Multi-Stage Document Approval Lifecycle

Phase 3: Real-Time Collaboration & Platform Polish
  ├── M3.1: Socket.IO Event-Driven Notifications & Live Presence
  ├── M3.2: Analytics Dashboard & Advanced Document Search/Filters
  └── M3.3: Chrome Extension Production Polish

Phase 4: Production Deployment, Quality Assurance & Viva Readiness
  ├── M4.1: Docker Containerization & Cloud Deployment
  ├── M4.2: End-to-End Testing & Security Audit
  └── M4.3: Final Project Report, IEEE SRS, Presentation (PPT) & Viva Prep
```

---

## 2. Milestone Deliverables

### Phase 1: Core Foundation & Stability
- **M1.1:** `.gitignore` protection, `.env.example` templates, standalone `npm run test:db` script, and Atlas connectivity guidance.
- **M1.2:** Patch `checkDocumentAccess` in `server/middlewares/auth.js` to eliminate the global role bypass. Protect all routes in `server/routes/versions.js` (`/rollback`, `/approve`, `/:id`, `/diff`).
- **M1.3:** Install `client/node_modules`, ensure zero build errors in Vite, sync frontend permissions in `DocumentPage.jsx`.
- **M1.4:** Setup Jest/Supertest in `server/` with automated test suites for Auth, Documents, ACL, Versions, and Rollback.
- **M1.5:** Complete Proposal, Synopsis, IEEE 830 SRS, and system diagrams (Architecture, DFD L0/L1, Use Case, ER, Sequence, Activity).

### Phase 2: Git Version Control Engine
- **M2.1:** Implement `Branch` schema, branch creation from commit, branch listing, and branch switching on the frontend.
- **M2.2:** Implement `MergeRequest` schema, MR creation, reviewer assignment, status tracking, and review discussions.
- **M2.3:** Implement 3-way text merge engine (`base` vs `source` vs `target`), detect conflict blocks (`<<<<<<<`, `=======`, `>>>>>>>`), and interactive conflict resolution UI.
- **M2.4:** Implement document approval workflow (`Draft` -> `Submitted` -> `Under Review` -> `Approved` / `Revision Required` -> `Published`).

### Phase 3: Real-Time & Collaboration
- **M3.1:** Socket.IO integration for live notifications, presence avatars, and document state broadcasts.
- **M3.2:** Document analytics dashboard and search/filtering by tags and roles.
- **M3.3:** Chrome Extension Manifest V3 polish and badge counts.

### Phase 4: Deployment & Academic Defense
- **M4.1:** Docker multi-stage containerization and cloud hosting configuration.
- **M4.2:** Comprehensive security audit and end-to-end regression testing.
- **M4.3:** 80+ page B.Tech final report, university presentation PPT, and viva defense guide.

---

## 3. Strict Quality Gates Before Marking Any Task Complete
1. **Compilation/Build Gate:** Zero syntax/build errors.
2. **Automated Test Gate:** All tests passing.
3. **Audit Gate:** Task recorded in `WORK_LOG.md` with files changed and verification commands.
