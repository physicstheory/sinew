import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sinew-'));
const { createMockReprise } = await import('../dev/mock-reprise.js');
const mock = createMockReprise();
await new Promise((r) => mock.server.listen(0, r));
process.env.REPRISE_API_URL = `http://127.0.0.1:${mock.server.address().port}`;

// fake Parallel endpoint
let parallelCalls = [];
const par = http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  parallelCalls.push({ key: req.headers['x-api-key'], body: JSON.parse(Buffer.concat(chunks)) });
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ results: [{ url: 'https://www.example.org/rear-delts', title: 'Rear delt training', excerpts: ['Face pulls and reverse flys bias the rear delts well.'] }] }));
});
await new Promise((r) => par.listen(0, r));
process.env.PARALLEL_API_URL = `http://127.0.0.1:${par.address().port}/v1/search`;
process.env.PARALLEL_API_KEY = 'test-key';

const { createApp } = await import('../server.js');
const { coach, sanitizeProfile } = await import('../lib/planner.js');
const { EXERCISES } = await import('../public/js/exercises.js');
const app = createApp({ dataDir });
await new Promise((r) => app.server.listen(0, r));
const base = `http://127.0.0.1:${app.server.address().port}`;
let cookie = '';
const api = async (method, url, body) => {
  const r = await fetch(base + url, { method, headers: { 'content-type': 'application/json', 'x-sinew': '1', cookie }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  return { status: r.status, json: await r.json() };
};
test.after(() => { app.server.close(); mock.server.close(); par.close(); app.db.flush(); });

test('library data is internally consistent', () => {
  const ids = new Set();
  for (const e of EXERCISES) {
    assert.ok(!ids.has(e.id), 'dup id ' + e.id); ids.add(e.id);
    assert.ok(e.primary.length && e.keys.length >= 2 && e.steps.length >= 3 && e.cues.length && e.mistakes.length, e.id);
    for (const a of e.alt || []) assert.ok(EXERCISES.some((x) => x.id === a), `${e.id} alt ${a}`);
  }
});

test('planner respects injuries, equipment and days', () => {
  const r = coach('4 day plan, bad knees, dumbbells only', sanitizeProfile({}), {});
  assert.equal(r.kind, 'program'); assert.equal(r.program.days.length, 4);
  const byId = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
  for (const d of r.program.days) for (const x of d.exercises) {
    assert.ok(!byId[x.id].stress.includes('knee'), x.id + ' stresses knee');
    assert.ok(byId[x.id].needs.every((n) => ['dumbbell', 'bench'].includes(n)), x.id + ' needs ' + byId[x.id].needs);
  }
  const rec = coach('best exercises for chest, no equipment', sanitizeProfile({}), {});
  assert.equal(rec.kind, 'recommend'); assert.ok(rec.items.some((i) => i.id === 'push-up'));
  const follow = coach('Make it 3 days', sanitizeProfile({}), r.ctx);
  assert.equal(follow.program.days.length, 3); assert.deepEqual(follow.ctx.injuries, ['knee']);
});

test('auth: register, session, wrong password, logout', async () => {
  assert.equal((await api('POST', '/api/auth/register', { email: 'bad', password: 'password123' })).status, 400);
  const reg = await api('POST', '/api/auth/register', { name: 'Ada', email: 'Ada@Example.com', password: 'password123' });
  assert.equal(reg.status, 200); assert.equal(reg.json.user.email, 'ada@example.com');
  assert.equal((await api('POST', '/api/auth/register', { email: 'ada@example.com', password: 'password123' })).status, 409);
  assert.equal((await api('GET', '/api/me')).json.user.name, 'Ada');
  const saved = cookie; cookie = '';
  assert.equal((await api('GET', '/api/me')).json.user, null);
  assert.equal((await api('POST', '/api/auth/login', { email: 'ada@example.com', password: 'nope' })).status, 401);
  assert.equal((await api('POST', '/api/auth/login', { email: 'ada@example.com', password: 'password123' })).status, 200);
  assert.ok(cookie.startsWith('sid=')); void saved;
  app.db.flush();
  const dbText = fs.readFileSync(path.join(dataDir, 'db.json'), 'utf8');
  assert.ok(!dbText.includes('password123'), 'password is never stored in clear');
  assert.ok(dbText.includes('scrypt$'), 'password is hashed');
});

test('CSRF header is required for writes', async () => {
  const r = await fetch(base + '/api/auth/logout', { method: 'POST', headers: { cookie } });
  assert.equal(r.status, 403);
});

test('profile personalises the coach and Parallel search is called without personal data', async () => {
  const p = await api('PUT', '/api/profile', { profile: { goal: 'strength', level: 'beginner', days: 3, injuries: ['shoulder'], equipment: ['bodyweight', 'dumbbell', 'bench'] } });
  assert.equal(p.json.user.profile.goal, 'strength');
  parallelCalls = [];
  const c = await api('POST', '/api/coach', { message: 'rear delts' });
  assert.equal(c.json.kind, 'recommend'); assert.equal(c.json.personalised, true);
  assert.equal(c.json.search.live, true); assert.equal(c.json.search.sources[0].host, 'example.org');
  assert.ok(parallelCalls.length >= 2, 'searches run in parallel');
  const blob = JSON.stringify(parallelCalls);
  assert.ok(!/ada|example\.com/i.test(blob), 'no personal data leaves the server');
  assert.equal(parallelCalls[0].key, 'test-key');
  assert.ok(parallelCalls[0].body.search_queries.length >= 1 && parallelCalls[0].body.mode === 'fast');
});

test('programs: save, list, delete, ownership', async () => {
  const c = await api('POST', '/api/coach', { message: 'build me a 3 day plan' });
  const s = await api('POST', '/api/programs', { program: c.json.program });
  assert.equal(s.status, 200);
  const me = await api('GET', '/api/me'); assert.equal(me.json.programs.length, 1);
  assert.equal((await api('POST', '/api/programs', { program: { days: 'x' } })).status, 400);
  assert.equal((await api('DELETE', `/api/programs/${s.json.program.id}`)).status, 200);
  assert.equal((await api('GET', '/api/me')).json.programs.length, 0);
});

test('Reprise: export without link, link, send, pull profile, unlink', async () => {
  const c = await api('POST', '/api/coach', { message: 'build me a 3 day plan' });
  const pre = await api('POST', '/api/reprise/send', { program: c.json.program, day: 0 });
  assert.equal(pre.json.sent, false); assert.equal(pre.json.reason, 'not_linked');
  assert.equal(pre.json.payload.schema, 'sinew.workout.v1'); assert.equal(pre.json.payload.workouts.length, 1);
  assert.ok(pre.json.deeplink.startsWith('reprise://import?payload='));
  assert.equal((await api('POST', '/api/reprise/link', { email: 'a@b.co', password: 'wrong' })).status, 401);
  const link = await api('POST', '/api/reprise/link', { email: 'a@b.co', password: 'correct-horse' });
  assert.equal(link.json.reprise.linked, true);
  app.db.flush();
  assert.ok(!fs.readFileSync(path.join(dataDir, 'db.json'), 'utf8').includes('mock-token-123'), 'token encrypted at rest');
  const sent = await api('POST', '/api/reprise/send', { program: c.json.program });
  assert.equal(sent.json.sent, true); assert.equal(mock.received.length, 1); assert.equal(mock.received[0].workouts.length, 3);
  const ex0 = mock.received[0].workouts[0].exercises[0];
  assert.ok(ex0.name && ex0.sets.length >= 1 && ex0.sets[0].repsMin);
  const pull = await api('POST', '/api/reprise/pull', {});
  assert.equal(pull.json.user.profile.goal, 'strength'); assert.equal(pull.json.user.profile.level, 'advanced'); assert.equal(pull.json.user.profile.days, 5);
  assert.equal((await api('POST', '/api/reprise/unlink', {})).json.reprise.linked, false);
});

test('installable app: manifest, versioned service worker, icons', async () => {
  const m = await fetch(base + '/manifest.webmanifest'); assert.equal(m.status, 200);
  const man = await m.json();
  assert.equal(man.display, 'standalone'); assert.ok(man.icons.some((i) => i.purpose === 'maskable')); assert.ok(man.shortcuts.length >= 2);
  for (const i of man.icons) assert.equal((await fetch(base + i.src)).status, 200, i.src);
  const sw = await fetch(base + '/sw.js'); const body = await sw.text();
  assert.ok(!body.includes('__BUILD__'), 'build id injected'); assert.equal(sw.headers.get('cache-control'), 'no-cache');
  assert.ok(/CACHE = 'sinew-[0-9a-z]+'/.test(body));
  const html = await (await fetch(base + '/')).text();
  assert.ok(html.includes('rel="manifest"') && html.includes('viewport-fit=cover') && html.includes('apple-touch-icon'));
});

test('static files, traversal and security headers', async () => {
  const r = await fetch(base + '/%2e%2e/server.js'); assert.notEqual(r.status, 200);
  const r2 = await fetch(base + '/js/exercises.js'); assert.equal(r2.status, 200);
  assert.ok(r2.headers.get('content-security-policy').includes("script-src 'self'"));
});
