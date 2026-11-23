process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_1234567890_min_32_chars';
delete process.env.MONGO_URI;

const request = require('supertest');
const app = require('../server');
const { connectDB, disconnectDB } = require('../config/db');

let aliceToken;
let bobToken;
let docId;
let v1Id;

beforeAll(async () => {
  await connectDB();

  // Create Alice
  const aliceRes = await request(app)
    .post('/api/auth/register')
    .send({
      username: 'alice_branch',
      email: 'alice_branch@example.com',
      password: 'password123',
    });
  aliceToken = aliceRes.body.token;

  // Create Bob
  const bobRes = await request(app)
    .post('/api/auth/register')
    .send({
      username: 'bob_branch',
      email: 'bob_branch@example.com',
      password: 'password123',
    });
  bobToken = bobRes.body.token;

  // Create document
  const docRes = await request(app)
    .post('/api/documents')
    .set('Authorization', `Bearer ${aliceToken}`)
    .send({
      title: 'Branching Test Document',
      content: 'Line 1: Initial specification',
      message: 'v1 on main',
      visibility: 'private',
    });

  docId = docRes.body.document._id;
  v1Id = docRes.body.version._id;
}, 30000);

afterAll(async () => {
  await disconnectDB();
}, 20000);

describe('=== Phase 2: Git Branching Engine Test Suite ===', () => {

  test('1. Document auto-provisions default "main" branch', async () => {
    const res = await request(app)
      .get(`/api/documents/${docId}/branches`)
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(1);

    const mainBranch = res.body.find((b) => b.name === 'main');
    expect(mainBranch).toBeDefined();
    expect(mainBranch.isDefault).toBe(true);
    expect(mainBranch.headVersionId._id).toBe(v1Id);
  });

  test('2. Unauthorized user (Bob) CANNOT create a branch on Alice private doc', async () => {
    const res = await request(app)
      .post(`/api/documents/${docId}/branches`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        name: 'bobs-branch',
      });

    expect(res.status).toBe(403);
  });

  test('3. Alice creates a new branch "feature-ui" from HEAD', async () => {
    const res = await request(app)
      .post(`/api/documents/${docId}/branches`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        name: 'feature-ui',
      });

    expect(res.status).toBe(201);
    expect(res.body.branch).toBeDefined();
    expect(res.body.branch.name).toBe('feature-ui');
    expect(res.body.branch.isDefault).toBe(false);
    expect(res.body.branch.baseVersionId._id).toBe(v1Id);
    expect(res.body.branch.headVersionId._id).toBe(v1Id);
  });

  test('4. Prevent creating duplicate branch name', async () => {
    const res = await request(app)
      .post(`/api/documents/${docId}/branches`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        name: 'feature-ui',
      });

    expect(res.status).toBe(409);
    expect(res.body.error).toContain('already exists');
  });

  test('5. Commit new version on "feature-ui" branch', async () => {
    const res = await request(app)
      .post(`/api/documents/${docId}/version`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        content: 'Line 1: Initial specification\nLine 2: New feature UI added',
        message: 'Add UI component to feature branch',
        branch: 'feature-ui',
      });

    expect(res.status).toBe(201);
    expect(res.body.version.versionNumber).toBe(2);
    expect(res.body.version.branchName).toBe('feature-ui');

    // Verify feature-ui HEAD advanced to v2
    const branchRes = await request(app)
      .get(`/api/documents/${docId}/branches/feature-ui`)
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(branchRes.status).toBe(200);
    expect(branchRes.body.branch.headVersionId._id).toBe(res.body.version._id);

    // Verify main branch HEAD is STILL v1 (branches are isolated!)
    const mainRes = await request(app)
      .get(`/api/documents/${docId}/branches/main`)
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(mainRes.body.branch.headVersionId._id).toBe(v1Id);
  });

  test('6. Commit new version on "main" branch independently', async () => {
    const res = await request(app)
      .post(`/api/documents/${docId}/version`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        content: 'Line 1: Initial specification\nLine 2: Bugfix on main branch',
        message: 'Fix critical issue on main',
        branch: 'main',
      });

    expect(res.status).toBe(201);
    expect(res.body.version.versionNumber).toBe(3);
    expect(res.body.version.branchName).toBe('main');

    // Main HEAD is now v3
    const mainRes = await request(app)
      .get(`/api/documents/${docId}/branches/main`)
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(mainRes.body.branch.headVersionId._id).toBe(res.body.version._id);
  });

  test('7. Filter versions by branch query parameter', async () => {
    // Feature branch query should only return versions on feature-ui
    const featureRes = await request(app)
      .get(`/api/documents/${docId}/versions?branch=feature-ui`)
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(featureRes.status).toBe(200);
    const featureBranchNames = featureRes.body.versions.map((v) => v.branchName);
    expect(featureBranchNames.every((b) => b === 'feature-ui')).toBe(true);

    // Main branch query should only return versions on main
    const mainRes = await request(app)
      .get(`/api/documents/${docId}/versions?branch=main`)
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(mainRes.status).toBe(200);
    const mainBranchNames = mainRes.body.versions.map((v) => v.branchName);
    expect(mainBranchNames.every((b) => b === 'main')).toBe(true);
  });

  test('8. Cannot delete default "main" branch', async () => {
    const res = await request(app)
      .delete(`/api/documents/${docId}/branches/main`)
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Cannot delete the default branch');
  });

  test('9. Delete non-default feature branch', async () => {
    // Create temporary branch
    await request(app)
      .post(`/api/documents/${docId}/branches`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'temp-branch' });

    const delRes = await request(app)
      .delete(`/api/documents/${docId}/branches/temp-branch`)
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(delRes.status).toBe(200);
    expect(delRes.body.message).toContain('deleted successfully');
  });
});
