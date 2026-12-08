process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_1234567890_min_32_chars';
delete process.env.MONGO_URI;

const request = require('supertest');
const app = require('../server');
const { connectDB, disconnectDB } = require('../config/db');
const { threeWayMerge, hasConflictMarkers } = require('../utils/mergeEngine');

let ownerToken;
let ownerId;
let editorToken;
let editorId;
let approverToken;
let approverId;
let outsiderToken;
let docId;

beforeAll(async () => {
  await connectDB();

  const register = async (username, email, role) => {
    const res = await request(app).post('/api/auth/register').send({
      username,
      email,
      password: 'password123',
      role,
    });
    return res.body;
  };

  const owner = await register('mr_owner', 'mr_owner@example.com', 'editor');
  ownerToken = owner.token;
  ownerId = owner.user.id;

  const editor = await register('mr_editor', 'mr_editor@example.com', 'editor');
  editorToken = editor.token;
  editorId = editor.user.id;

  const approver = await register('mr_approver', 'mr_approver@example.com', 'approver');
  approverToken = approver.token;
  approverId = approver.user.id;

  const outsider = await register('mr_outsider', 'mr_outsider@example.com', 'editor');
  outsiderToken = outsider.token;

  const docRes = await request(app)
    .post('/api/documents')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      title: 'Architecture Specification',
      description: 'Core design specification document',
      tags: ['architecture', 'btech'],
      content: 'Line 1: Title\nLine 2: Introduction\nLine 3: System Overview\nLine 4: Conclusion',
      message: 'Initial base version',
      visibility: 'private',
    });

  docId = docRes.body.document._id;

  // Assign editor and approver ACLs
  await request(app)
    .post(`/api/documents/${docId}/access`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      editors: [editorId],
      approvers: [approverId],
    });
}, 30000);

afterAll(async () => {
  await disconnectDB();
}, 20000);

describe('=== Unit Tests: 3-Way Text Merge Engine ===', () => {
  test('Auto-merges non-overlapping edits on separate lines cleanly', () => {
    const base = 'Line 1\nLine 2\nLine 3\nLine 4';
    const source = 'Line 1 (Feature Edit)\nLine 2\nLine 3\nLine 4';
    const target = 'Line 1\nLine 2\nLine 3\nLine 4 (Main Edit)';

    const res = threeWayMerge(base, source, target, { source: 'feature', target: 'main' });
    expect(res.hasConflicts).toBe(false);
    expect(res.conflicts).toHaveLength(0);
    expect(res.mergedContent).toBe('Line 1 (Feature Edit)\nLine 2\nLine 3\nLine 4 (Main Edit)');
  });

  test('Auto-merges identical concurrent edits without conflict', () => {
    const base = 'Alpha\nBeta\nGamma';
    const source = 'Alpha\nBeta-Updated\nGamma';
    const target = 'Alpha\nBeta-Updated\nGamma';

    const res = threeWayMerge(base, source, target);
    expect(res.hasConflicts).toBe(false);
    expect(res.mergedContent).toBe('Alpha\nBeta-Updated\nGamma');
  });

  test('Detects overlapping edits and produces standard conflict markers', () => {
    const base = 'Header\nOriginal Line\nFooter';
    const source = 'Header\nSource Version\nFooter';
    const target = 'Header\nTarget Version\nFooter';

    const res = threeWayMerge(base, source, target, { source: 'feat-x', target: 'main' });
    expect(res.hasConflicts).toBe(true);
    expect(res.conflicts).toHaveLength(1);
    expect(res.conflicts[0].sourceLines).toEqual(['Source Version']);
    expect(res.conflicts[0].targetLines).toEqual(['Target Version']);
    expect(hasConflictMarkers(res.mergedContent)).toBe(true);
    expect(res.mergedContent).toContain('<<<<<<< feat-x');
    expect(res.mergedContent).toContain('=======');
    expect(res.mergedContent).toContain('>>>>>>> main');
  });
});

describe('=== Integration Tests: Merge Requests, Conflict Resolution, Workflow, Comments & Analytics ===', () => {
  let cleanMrId;
  let conflictMrId;

  test('1. Non-overlapping branches auto-merge cleanly via Merge Request', async () => {
    // Create branch feature-clean
    await request(app)
      .post(`/api/documents/${docId}/branches`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ name: 'feature-clean' });

    // Editor modifies Line 2 on feature-clean
    await request(app)
      .post(`/api/documents/${docId}/version`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({
        content: 'Line 1: Title\nLine 2: Expanded Introduction\nLine 3: System Overview\nLine 4: Conclusion',
        message: 'Expand intro on feature-clean',
        branch: 'feature-clean',
      });

    // Owner modifies Line 4 on main concurrently
    await request(app)
      .post(`/api/documents/${docId}/version`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        content: 'Line 1: Title\nLine 2: Introduction\nLine 3: System Overview\nLine 4: Final Conclusion v2',
        message: 'Update conclusion on main',
        branch: 'main',
      });

    // Create MR
    const mrRes = await request(app)
      .post(`/api/documents/${docId}/merge-requests`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({
        title: 'Merge expanded intro',
        description: 'Adds expanded intro text',
        sourceBranch: 'feature-clean',
        targetBranch: 'main',
        reviewers: [approverId],
      });

    expect(mrRes.status).toBe(201);
    expect(mrRes.body.mergeRequest.mrNumber).toBe(1);
    expect(mrRes.body.mergeRequest.hasConflicts).toBe(false);
    cleanMrId = mrRes.body.mergeRequest._id;

    // Approver reviews MR
    const revRes = await request(app)
      .post(`/api/documents/${docId}/merge-requests/${cleanMrId}/review`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ decision: 'approved', comment: 'Looks clean and ready to merge.' });

    expect(revRes.status).toBe(200);
    expect(revRes.body.mergeRequest.status).toBe('approved');

    // Execute clean auto-merge
    const mergeRes = await request(app)
      .post(`/api/documents/${docId}/merge-requests/${cleanMrId}/merge`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});

    expect(mergeRes.status).toBe(200);
    expect(mergeRes.body.mergeRequest.status).toBe('merged');
    expect(mergeRes.body.mergedVersion.content).toBe(
      'Line 1: Title\nLine 2: Expanded Introduction\nLine 3: System Overview\nLine 4: Final Conclusion v2'
    );
    expect(mergeRes.body.mergedVersion.mergeMetadata.sourceBranch).toBe('feature-clean');
  });

  test('2. Conflicting branches detect conflict (409), block unresolved markers (400), and merge after resolution', async () => {
    await request(app)
      .post(`/api/documents/${docId}/branches`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ name: 'feature-conflict' });

    // Both edit Line 3 differently
    await request(app)
      .post(`/api/documents/${docId}/version`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({
        content: 'Line 1: Title\nLine 2: Expanded Introduction\nLine 3: Microservices Overview\nLine 4: Final Conclusion v2',
        message: 'Change overview to Microservices',
        branch: 'feature-conflict',
      });

    await request(app)
      .post(`/api/documents/${docId}/version`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        content: 'Line 1: Title\nLine 2: Expanded Introduction\nLine 3: Modular Monolith Overview\nLine 4: Final Conclusion v2',
        message: 'Change overview to Modular Monolith',
        branch: 'main',
      });

    const mrRes = await request(app)
      .post(`/api/documents/${docId}/merge-requests`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({
        title: 'Switch architecture overview',
        sourceBranch: 'feature-conflict',
        targetBranch: 'main',
      });

    expect(mrRes.status).toBe(201);
    expect(mrRes.body.mergeRequest.hasConflicts).toBe(true);
    expect(mrRes.body.mergeRequest.conflictCount).toBe(1);
    conflictMrId = mrRes.body.mergeRequest._id;

    // Attempt auto-merge -> 409 Conflict
    const blockedMerge = await request(app)
      .post(`/api/documents/${docId}/merge-requests/${conflictMrId}/merge`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});
    expect(blockedMerge.status).toBe(409);
    expect(blockedMerge.body.conflicts).toHaveLength(1);

    // Attempt resolvedContent that still has conflict markers -> 400
    const badResolve = await request(app)
      .post(`/api/documents/${docId}/merge-requests/${conflictMrId}/merge`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        resolvedContent: '<<<<<<< feature-conflict\nA\n=======\nB\n>>>>>>> main',
      });
    expect(badResolve.status).toBe(400);

    // Resolve cleanly and merge
    const goodResolve = await request(app)
      .post(`/api/documents/${docId}/merge-requests/${conflictMrId}/merge`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        resolvedContent:
          'Line 1: Title\nLine 2: Expanded Introduction\nLine 3: Hybrid Modular Microservices Overview\nLine 4: Final Conclusion v2',
        commitMessage: 'Resolved MR #2 conflict with Hybrid approach',
      });
    expect(goodResolve.status).toBe(200);
    expect(goodResolve.body.mergeRequest.status).toBe('merged');
    expect(goodResolve.body.mergedVersion.content).toContain('Hybrid Modular Microservices Overview');
  });

  test('3. Outsider cannot access or create Merge Requests on private document', async () => {
    const res = await request(app)
      .get(`/api/documents/${docId}/merge-requests`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(res.status).toBe(403);
  });

  test('4. Multi-stage Approval Lifecycle enforces roles & transitions', async () => {
    // Draft -> Submitted (editor allowed)
    const subRes = await request(app)
      .post(`/api/documents/${docId}/workflow/transition`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ targetStatus: 'Submitted', comment: 'Ready for review' });
    expect(subRes.status).toBe(200);
    expect(subRes.body.workflowStatus).toBe('Submitted');

    // Submitted -> Under Review (approver allowed)
    const revRes = await request(app)
      .post(`/api/documents/${docId}/workflow/transition`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ targetStatus: 'Under Review', comment: 'Review started' });
    expect(revRes.status).toBe(200);
    expect(revRes.body.workflowStatus).toBe('Under Review');

    // Editor CANNOT approve directly (403)
    const forbiddenApprove = await request(app)
      .post(`/api/documents/${docId}/workflow/transition`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ targetStatus: 'Approved' });
    expect(forbiddenApprove.status).toBe(403);

    // Approver requests revision -> Revision Required
    const revReqRes = await request(app)
      .post(`/api/documents/${docId}/workflow/transition`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ targetStatus: 'Revision Required', comment: 'Please clarify section 3' });
    expect(revReqRes.status).toBe(200);
    expect(revReqRes.body.workflowStatus).toBe('Revision Required');

    // Editor resubmits -> Submitted -> Under Review -> Approved -> Published
    await request(app)
      .post(`/api/documents/${docId}/workflow/transition`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ targetStatus: 'Submitted', comment: 'Clarified' });

    await request(app)
      .post(`/api/documents/${docId}/workflow/transition`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ targetStatus: 'Under Review' });

    const appRes = await request(app)
      .post(`/api/documents/${docId}/workflow/transition`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ targetStatus: 'Approved', comment: 'Approved final spec' });
    expect(appRes.status).toBe(200);
    expect(appRes.body.workflowStatus).toBe('Approved');

    const pubRes = await request(app)
      .post(`/api/documents/${docId}/workflow/transition`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ targetStatus: 'Published', comment: 'Published officially' });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.workflowStatus).toBe('Published');
    expect(pubRes.body.publishedVersionId).toBeDefined();
  });

  test('5. Comments, Persistent Notifications, Search/Tags & Analytics APIs work end-to-end', async () => {
    // Create comment
    const commentRes = await request(app)
      .post(`/api/documents/${docId}/comments`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ body: 'Section 3 looks great after hybrid merge!', lineNumber: 3 });
    expect(commentRes.status).toBe(201);
    const commentId = commentRes.body.comment._id;

    // Resolve comment
    const resolveRes = await request(app)
      .patch(`/api/documents/${docId}/comments/${commentId}/resolve`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.comment.resolved).toBe(true);

    // Owner should have received notifications from MR/Workflow/Comment actions
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.notifications.length).toBeGreaterThan(0);

    // Filter documents by tag and workflow status
    const filterRes = await request(app)
      .get('/api/documents/my?tag=architecture&status=Published')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(filterRes.status).toBe(200);
    expect(filterRes.body).toHaveLength(1);
    expect(filterRes.body[0].title).toBe('Architecture Specification');

    // Workspace Analytics
    const analyticsRes = await request(app)
      .get('/api/documents/analytics')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.summary.totalDocuments).toBeGreaterThanOrEqual(1);
    expect(analyticsRes.body.summary.mergedMergeRequests).toBe(2);
    expect(analyticsRes.body.workflowBreakdown.Published).toBe(1);
  });

  test('6. PDF upload extracts text cleanly using pdf-parse v2', async () => {
    const minPdf = Buffer.from(
      '%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n4 0 obj<< /Length 44 >>stream\nBT /F1 12 Tf 10 100 Td (Hello OfficeGit PDF) Tj ET\nendstream\nendobj\n5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000335 00000 n \ntrailer<< /Size 6 /Root 1 0 R >>\nstartxref\n405\n%%EOF'
    );

    const uploadRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', minPdf, 'sample-spec.pdf');

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.document.fileType).toBe('pdf');
    expect(uploadRes.body.version.content).toContain('Hello OfficeGit PDF');
  });
});
