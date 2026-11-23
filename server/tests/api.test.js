process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_1234567890_min_32_chars';
delete process.env.MONGO_URI; // Force in-memory MongoDB for tests

const request = require('supertest');
const app = require('../server');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Document = require('../models/Document');
const Version = require('../models/Version');

let aliceToken;
let aliceId;
let bobToken;
let bobId;
let charlieToken;
let charlieId;
let testDocId;
let v1Id;
let v2Id;

jest.setTimeout(180000);

beforeAll(async () => {
  await connectDB();
}, 180000);

afterAll(async () => {
  await disconnectDB();
}, 30000);

describe('=== Phase 1: OfficeGit Core Security & RBAC Test Suite ===', () => {

  describe('1. Authentication Flow', () => {
    test('Register Alice (Owner)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'alice',
          email: 'alice@example.com',
          password: 'password123',
          role: 'editor',
        });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.username).toBe('alice');
      aliceToken = res.body.token;
      aliceId = res.body.user.id;
    });

    test('Register Bob (External Editor with global editor role)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'bob',
          email: 'bob@example.com',
          password: 'password123',
          role: 'editor',
        });

      expect(res.status).toBe(201);
      bobToken = res.body.token;
      bobId = res.body.user.id;
    });

    test('Register Charlie (Approver)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'charlie',
          email: 'charlie@example.com',
          password: 'password123',
          role: 'approver',
        });

      expect(res.status).toBe(201);
      charlieToken = res.body.token;
      charlieId = res.body.user.id;
    });

    test('Login verification for Alice', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'alice@example.com',
          password: 'password123',
        });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
    });
  });

  describe('2. Document Creation & Initial Version', () => {
    test('Alice creates a private document with Initial Version', async () => {
      const res = await request(app)
        .post('/api/documents')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({
          title: 'Project Specification',
          content: 'Line 1: Project Overview\nLine 2: System Architecture\nLine 3: Initial Draft',
          message: 'Initial project specification commit',
          visibility: 'private',
        });

      expect(res.status).toBe(201);
      expect(res.body.document).toBeDefined();
      expect(res.body.version).toBeDefined();
      expect(res.body.version.versionNumber).toBe(1);

      testDocId = res.body.document._id;
      v1Id = res.body.version._id;
    });
  });

  describe('3. Strict RBAC Enforcement (Preventing Global Role Bypass)', () => {
    test('Bob (unauthorized) CANNOT view Alice private document', async () => {
      const res = await request(app)
        .get(`/api/documents/${testDocId}`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error).toContain('You do not have access to this document');
    });

    test('Bob (unauthorized) CANNOT commit a new version on Alice document', async () => {
      const res = await request(app)
        .post(`/api/documents/${testDocId}/version`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({
          content: 'Hacked content by Bob',
          message: 'Malicious commit',
        });

      expect(res.status).toBe(403);
    });

    test('Bob (unauthorized) CANNOT fetch Alice version content directly', async () => {
      const res = await request(app)
        .get(`/api/versions/${v1Id}`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(403);
    });

    test('Bob (unauthorized) CANNOT rollback Alice version', async () => {
      const res = await request(app)
        .post(`/api/versions/${v1Id}/rollback`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(403);
    });

    test('Bob (unauthorized) CANNOT approve Alice version', async () => {
      const res = await request(app)
        .post(`/api/versions/${v1Id}/approve`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(403);
    });
  });

  describe('4. Authorized Version Creation & Text Diff', () => {
    test('Alice commits a new version (v2)', async () => {
      const res = await request(app)
        .post(`/api/documents/${testDocId}/version`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({
          content: 'Line 1: Project Overview\nLine 2: System Architecture\nLine 3: Revised Implementation Plan\nLine 4: Additional Requirements',
          message: 'Updated section 3 and added section 4',
        });

      expect(res.status).toBe(201);
      expect(res.body.version.versionNumber).toBe(2);
      v2Id = res.body.version._id;
    });

    test('Alice views diff between v1 and v2', async () => {
      const res = await request(app)
        .get(`/api/versions/diff?version1=${v1Id}&version2=${v2Id}`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.diff).toBeDefined();
      expect(res.body.diff.stats.additions).toBeGreaterThan(0);
      expect(res.body.diff.changes.length).toBeGreaterThan(0);
    });

    test('Bob CANNOT view diff on Alice private document', async () => {
      const res = await request(app)
        .get(`/api/versions/diff?version1=${v1Id}&version2=${v2Id}`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(403);
    });
  });

  describe('5. Non-Destructive Rollback Flow', () => {
    test('Alice rolls back to v1 (creates non-destructive v3 with v1 content)', async () => {
      const res = await request(app)
        .post(`/api/versions/${v1Id}/rollback`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(201);
      expect(res.body.version.versionNumber).toBe(3);
      expect(res.body.version.message).toContain('Rollback to v1');

      // Verify content matches v1
      const v1Res = await request(app)
        .get(`/api/versions/${v1Id}`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.body.version.content).toBe(v1Res.body.version.content);
    });
  });

  describe('6. Approval Workflow & Audit Trail', () => {
    test('Alice grants Charlie approver access on the document', async () => {
      const res = await request(app)
        .post(`/api/documents/${testDocId}/access`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({
          approvers: [charlieId],
        });

      expect(res.status).toBe(200);
      expect(res.body.document.accessControl.approvers).toContain(charlieId);
    });

    test('Charlie (authorized approver) approves version 2', async () => {
      const res = await request(app)
        .post(`/api/versions/${v2Id}/approve`)
        .set('Authorization', `Bearer ${charlieToken}`);

      expect(res.status).toBe(200);
      expect(res.body.version.isApproved).toBe(true);
    });

    test('Alice reviews the audit trail showing all actions', async () => {
      const res = await request(app)
        .get(`/api/documents/${testDocId}/audit`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.logs).toBeDefined();

      const actions = res.body.logs.map((log) => log.action);
      expect(actions).toContain('CREATE');
      expect(actions).toContain('EDIT');
      expect(actions).toContain('ROLLBACK');
      expect(actions).toContain('ACCESS_CHANGE');
      expect(actions).toContain('APPROVE');
    });
  });
});
