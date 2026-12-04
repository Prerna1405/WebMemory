import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { prisma } from '../lib/prisma';
import { ensureFtsTables } from '../lib/fts';

const app = createApp();

let userAToken = '';
let userBToken = '';
let userAEmail = '';
let userBEmail = '';
let resourceId1 = '';
let resourceId2 = '';
let collectionId = '';
let noteId = '';
let relationshipId = '';

beforeAll(async () => {
  await ensureFtsTables();
  const suffix = Date.now();
  userAEmail = `test-a-${suffix}@webmemory.local`;
  userBEmail = `test-b-${suffix}@webmemory.local`;
});

afterAll(async () => {
  // Clean up test users (cascades to all owned records)
  await prisma.user.deleteMany({
    where: { email: { in: [userAEmail, userBEmail] } },
  });
  await prisma.$disconnect();
});

describe('WebMemory API & Security Integration Tests', () => {
  it('health endpoint responds ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/resources');
    expect(res.status).toBe(401);
  });

  it('registers two users and hashes passwords securely', async () => {
    const resA = await request(app).post('/api/auth/register').send({
      name: 'Alice Test',
      email: userAEmail,
      password: 'StrongPassword123!',
    });
    expect(resA.status).toBe(201);
    expect(resA.body.token).toBeTruthy();
    expect(resA.body.user.passwordHash).toBeUndefined();
    userAToken = resA.body.token;

    const resB = await request(app).post('/api/auth/register').send({
      name: 'Bob Test',
      email: userBEmail,
      password: 'StrongPassword456!',
    });
    expect(resB.status).toBe(201);
    userBToken = resB.body.token;

    // Duplicate email rejected
    const dup = await request(app).post('/api/auth/register').send({
      name: 'Alice Duplicate',
      email: userAEmail,
      password: 'StrongPassword123!',
    });
    expect(dup.status).toBe(409);
  });

  it('logs in and fetches current user profile', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: userAEmail,
      password: 'StrongPassword123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    const wrong = await request(app).post('/api/auth/login').send({
      email: userAEmail,
      password: 'WrongPassword!',
    });
    expect(wrong.status).toBe(401);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(userAEmail);
  });

  it('creates a collection', async () => {
    const res = await request(app)
      .post('/api/collections')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Distributed Systems',
        description: 'Consensus, replication, and fault tolerance.',
        icon: 'Layers',
        color: '#3b82f6',
      });
    expect(res.status).toBe(201);
    collectionId = res.body.collection.id;
  });

  it('saves resources, normalizes URLs, prevents duplicates and rejects unsafe schemes', async () => {
    const badScheme = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ url: 'javascript:alert(1)', title: 'Evil' });
    expect(badScheme.status).toBe(400);

    const r1 = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        url: 'https://raft.github.io/?utm_source=test',
        title: 'Raft Consensus Algorithm',
        description: 'Understandable distributed consensus protocol.',
        resourceType: 'research',
        category: 'Engineering',
        tags: ['consensus', 'distributed'],
        collectionId,
        importance: 5,
      });
    expect(r1.status).toBe(201);
    resourceId1 = r1.body.resource.id;

    // Duplicate detection after stripping tracking param
    const dup = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        url: 'https://raft.github.io/',
        title: 'Raft Duplicate',
      });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('DUPLICATE_RESOURCE');

    const r2 = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        url: 'https://sqlite.org/fts5.html',
        title: 'SQLite FTS5 Search Guide',
        description: 'Full-text search indexing in SQLite.',
        resourceType: 'documentation',
        category: 'Engineering',
        tags: ['distributed', 'sqlite'],
        collectionId,
      });
    expect(r2.status).toBe(201);
    resourceId2 = r2.body.resource.id;
  });

  it('blocks SSRF metadata fetch attempts to local/private addresses', async () => {
    const blockedUrls = [
      'http://127.0.0.1:4000/api/health',
      'http://localhost:8080/admin',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.1/',
      'http://192.168.1.1/',
    ];

    for (const url of blockedUrls) {
      const res = await request(app)
        .post('/api/resources/metadata')
        .set('Authorization', `Bearer ${userAToken}`)
        .send({ url });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('SSRF_BLOCKED');
    }
  });

  it('strictly isolates data between users', async () => {
    const stealResource = await request(app)
      .get(`/api/resources/${resourceId1}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(stealResource.status).toBe(404);

    const stealDelete = await request(app)
      .delete(`/api/resources/${resourceId1}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(stealDelete.status).toBe(404);

    const stealCollection = await request(app)
      .get(`/api/collections/${collectionId}`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(stealCollection.status).toBe(404);

    const searchB = await request(app)
      .get('/api/search?q=Raft')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(searchB.status).toBe(200);
    expect(searchB.body.resources.length).toBe(0);
  });

  it('searches via SQLite FTS5 across resources and notes', async () => {
    const noteRes = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        title: 'Leader Election Insights',
        content: 'Raft uses randomized election timeouts to avoid split votes.',
        tags: 'raft, consensus',
        resourceId: resourceId1,
      });
    expect(noteRes.status).toBe(201);
    noteId = noteRes.body.note.id;

    const searchRes = await request(app)
      .get('/api/search?q=consensus&saveHistory=true')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.engine).toBe('SQLite FTS5');
    expect(searchRes.body.resources.some((r: any) => r.id === resourceId1)).toBe(true);
    expect(searchRes.body.notes.some((n: any) => n.id === noteId)).toBe(true);
  });

  it('creates manual graph relationship and returns graph data', async () => {
    const relRes = await request(app)
      .post('/api/graph/relationships')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        sourceResourceId: resourceId1,
        targetResourceId: resourceId2,
        relationshipType: 'related',
        note: 'Both matter for indexing replicated logs.',
      });
    expect(relRes.status).toBe(201);
    relationshipId = relRes.body.relationship.id;

    const graphRes = await request(app)
      .get('/api/graph')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(graphRes.status).toBe(200);
    expect(graphRes.body.nodes.length).toBe(2);
    expect(graphRes.body.edges.some((e: any) => e.relationshipId === relationshipId)).toBe(true);
  });

  it('returns real dashboard, rediscover, analytics, and activity data', async () => {
    const [dash, red, ana, act] = await Promise.all([
      request(app).get('/api/dashboard').set('Authorization', `Bearer ${userAToken}`),
      request(app).get('/api/rediscover').set('Authorization', `Bearer ${userAToken}`),
      request(app).get('/api/analytics').set('Authorization', `Bearer ${userAToken}`),
      request(app).get('/api/activities').set('Authorization', `Bearer ${userAToken}`),
    ]);

    expect(dash.status).toBe(200);
    expect(dash.body.stats.totalResources).toBe(2);
    expect(red.status).toBe(200);
    expect(red.body.randomResource).toBeTruthy();
    expect(ana.status).toBe(200);
    expect(ana.body.summary.totalResources).toBe(2);
    expect(act.status).toBe(200);
    expect(act.body.activities.length).toBeGreaterThan(0);
  });

  it('imports HTML bookmarks and exports CSV, Markdown, and JSON', async () => {
    const bookmarkHtml = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
      <DL><p>
        <DT><H3>Imported Folder</H3>
        <DL><p>
          <DT><A HREF="https://example.org/guide">Example Guide</A>
          <DT><A HREF="https://raft.github.io/">Duplicate Raft</A>
          <DT><A HREF="javascript:alert(1)">Bad Bookmark</A>
        </DL><p>
      </DL><p>`;

    const importRes = await request(app)
      .post('/api/io/import/bookmarks')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ html: bookmarkHtml });
    expect(importRes.status).toBe(200);
    expect(importRes.body.imported).toBe(1);
    expect(importRes.body.duplicates).toBe(1);

    const [csvRes, mdRes, jsonRes] = await Promise.all([
      request(app).get('/api/io/export/csv').set('Authorization', `Bearer ${userAToken}`),
      request(app).get('/api/io/export/markdown').set('Authorization', `Bearer ${userAToken}`),
      request(app).get('/api/io/export/json').set('Authorization', `Bearer ${userAToken}`),
    ]);

    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('Example Guide');
    expect(mdRes.status).toBe(200);
    expect(mdRes.text).toContain('Leader Election Insights');
    expect(jsonRes.status).toBe(200);
    const parsed = JSON.parse(jsonRes.text);
    expect(parsed.resources.length).toBe(3);
  });
});
