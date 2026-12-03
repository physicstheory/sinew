// Sinew server: static files + JSON API. Zero runtime dependencies (Node >= 20).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { openDb } from './lib/db.js';
import * as auth from './lib/auth.js';
import { coach, sanitizeProfile, DEFAULT_PROFILE } from './lib/planner.js';
import { research } from './lib/parallel.js';
import * as reprise from './lib/reprise.js';
import { EXERCISE_MAP } from './public/js/exercises.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(here, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (m) => new HttpError(400, m);

export function createApp({ dataDir = process.env.DATA_DIR || path.join(here, 'data'), secureCookies = process.env.SECURE_COOKIES === '1' } = {}) {
  const db = openDb(dataDir);
  const authLimit = auth.rateLimiter(12, 5 * 60e3);
  const coachLimit = auth.rateLimiter(40, 60e3);

  const publicUser = (u) => u && ({
    id: u.id, name: u.name, email: u.email, profile: u.profile || DEFAULT_PROFILE,
    reprise: { linked: !!u.reprise?.tokenEnc, email: u.reprise?.email || null, linkedAt: u.reprise?.linkedAt || null },
  });
  const programsOf = (u) => Object.values(db.data.programs).filter((p) => p.userId === u.id).sort((a, b) => b.createdAt - a.createdAt)
    .map(({ userId, ...p }) => p);

  async function readJson(req) {
    const ct = req.headers['content-type'] || '';
    const chunks = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > 1e6) throw new HttpError(413, 'Body too large'); chunks.push(c); }
    if (!n) return {};
    if (!ct.includes('application/json')) throw new HttpError(415, 'Send JSON');
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw bad('Invalid JSON'); }
  }
  function send(res, status, body, headers = {}) {
    const s = typeof body === 'string' ? body : JSON.stringify(body);
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
    res.end(s);
  }
  const setCookie = (res, token, maxAge) => res.setHeader('set-cookie',
    `sid=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secureCookies || res.https ? '; Secure' : ''}`);

  // validate a program/workout coming from the client before storing or exporting
  function cleanProgram(p) {
    if (!p || typeof p !== 'object' || !Array.isArray(p.days)) throw bad('Invalid program');
    return {
      name: String(p.name || 'My program').slice(0, 120), goal: String(p.goal || '').slice(0, 20), level: String(p.level || '').slice(0, 20),
      notes: Array.isArray(p.notes) ? p.notes.slice(0, 10).map((x) => String(x).slice(0, 300)) : [],
      days: p.days.slice(0, 7).map((d, i) => ({
        name: String(d.name || `Day ${i + 1}`).slice(0, 80), kind: String(d.kind || '').slice(0, 12), minutes: +d.minutes || null,
        exercises: (d.exercises || []).slice(0, 14).filter((x) => EXERCISE_MAP[x.id]).map((x) => ({
          id: x.id, sets: Math.max(1, Math.min(10, +x.sets || 3)), reps: String(x.reps || '8–12').slice(0, 20), rest: Math.max(0, Math.min(600, +x.rest || 60)),
          rpe: x.rpe ? String(x.rpe).slice(0, 12) : undefined, note: x.note ? String(x.note).slice(0, 200) : undefined,
        })),
      })),
    };
  }

  const routes = {
    'POST /api/auth/register': async (ctx) => {
      const { name, email, password } = ctx.body;
      if (!auth.emailOk(email)) throw bad('Enter a valid email address');
      if (typeof password !== 'string' || password.length < 8 || password.length > 200) throw bad('Password must be at least 8 characters');
      const em = email.trim().toLowerCase();
      if (Object.values(db.data.users).some((u) => u.email === em)) throw new HttpError(409, 'An account with that email already exists');
      const user = { id: db.id(), name: String(name || em.split('@')[0]).trim().slice(0, 60), email: em, pass: await auth.hashPassword(password), profile: sanitizeProfile(ctx.body.profile || {}), createdAt: Date.now() };
      db.data.users[user.id] = user; db.data.favorites[user.id] = [];
      setCookie(ctx.res, auth.createSession(db, user.id), 30 * 86400);
      db.save();
      return { user: publicUser(user) };
    },
    'POST /api/auth/login': async (ctx) => {
      const { email, password } = ctx.body;
      const em = String(email || '').trim().toLowerCase();
      const user = Object.values(db.data.users).find((u) => u.email === em);
      const ok = user ? await auth.verifyPassword(String(password || ''), user.pass) : (await auth.hashPassword('x'), false);
      if (!ok) throw new HttpError(401, 'Email or password is incorrect');
      setCookie(ctx.res, auth.createSession(db, user.id), 30 * 86400);
      return { user: publicUser(user) };
    },
    'POST /api/auth/logout': async (ctx) => { auth.destroySession(db, ctx.token); setCookie(ctx.res, '', 0); return { ok: true }; },
    'GET /api/me': async (ctx) => {
      if (!ctx.user) return { user: null, reprise: { configured: reprise.configured() }, search: { live: !!process.env.PARALLEL_API_KEY } };
      return { user: publicUser(ctx.user), favorites: db.data.favorites[ctx.user.id] || [], programs: programsOf(ctx.user),
        reprise: { configured: reprise.configured(), ...publicUser(ctx.user).reprise }, search: { live: !!process.env.PARALLEL_API_KEY } };
    },
    'PUT /api/profile': async (ctx) => {
      need(ctx);
      ctx.user.profile = sanitizeProfile(ctx.body.profile || {});
      if (ctx.body.name) ctx.user.name = String(ctx.body.name).trim().slice(0, 60);
      db.save(); return { user: publicUser(ctx.user) };
    },
    'POST /api/coach': async (ctx) => {
      if (!coachLimit(ctx.ip)) throw new HttpError(429, 'Slow down a little: too many requests');
      const msg = String(ctx.body.message ?? '').slice(0, 600);
      const profile = ctx.user ? sanitizeProfile(ctx.user.profile) : sanitizeProfile(ctx.body.profile || {});
      const result = coach(msg, profile, typeof ctx.body.ctx === 'object' && ctx.body.ctx ? ctx.body.ctx : {});
      const c = result.constraints;
      const sources = await research({ ...c, intent: result.kind === 'program' ? 'program' : 'recommend' });
      return { ...result, constraints: undefined, search: sources, personalised: !!ctx.user };
    },
    'POST /api/programs': async (ctx) => {
      need(ctx);
      if (programsOf(ctx.user).length >= 50) throw bad('You can save up to 50 programs');
      const data = cleanProgram(ctx.body.program);
      const p = { id: db.id(), userId: ctx.user.id, createdAt: Date.now(), ...data };
      db.data.programs[p.id] = p; db.save();
      const { userId, ...out } = p; return { program: out };
    },
    'DELETE /api/programs/:id': async (ctx) => {
      need(ctx);
      const p = db.data.programs[ctx.params.id];
      if (!p || p.userId !== ctx.user.id) throw new HttpError(404, 'Not found');
      delete db.data.programs[p.id]; db.save(); return { ok: true };
    },
    'POST /api/favorites/:id': async (ctx) => {
      need(ctx);
      if (!EXERCISE_MAP[ctx.params.id]) throw new HttpError(404, 'Unknown exercise');
      const f = (db.data.favorites[ctx.user.id] ||= []);
      const i = f.indexOf(ctx.params.id);
      if (i >= 0) f.splice(i, 1); else f.push(ctx.params.id);
      db.save(); return { favorites: f };
    },
    'POST /api/reprise/link': async (ctx) => {
      need(ctx);
      if (!reprise.configured()) throw new HttpError(501, 'Reprise API is not configured on this server (set REPRISE_API_URL)');
      let token = ctx.body.token, email = ctx.body.email;
      if (!token) {
        if (!ctx.body.email || !ctx.body.password) throw bad('Enter your Reprise email and password, or paste an access token');
        try { ({ token, email } = await reprise.login(String(ctx.body.email), String(ctx.body.password))); }
        catch (e) { throw new HttpError(e.status === 401 || e.status === 403 ? 401 : 502, `Reprise: ${e.message}`); }
      }
      ctx.user.reprise = { tokenEnc: db.seal(String(token)), email: email || null, linkedAt: Date.now() };
      db.save();
      return { reprise: { linked: true, email: ctx.user.reprise.email } };
    },
    'POST /api/reprise/unlink': async (ctx) => { need(ctx); delete ctx.user.reprise; db.save(); return { reprise: { linked: false } }; },
    'POST /api/reprise/pull': async (ctx) => {
      need(ctx);
      const tok = ctx.user.reprise?.tokenEnc && db.unseal(ctx.user.reprise.tokenEnc);
      if (!tok) throw bad('Link your Reprise account first');
      let r; try { r = await reprise.pullProfile(tok); } catch (e) { throw new HttpError(502, `Reprise: ${e.message}`); }
      const mapped = reprise.mapProfile(r);
      ctx.user.profile = sanitizeProfile({ ...ctx.user.profile, ...mapped }); db.save();
      return { user: publicUser(ctx.user), imported: Object.keys(mapped) };
    },
    // Build the export payload; if the user is linked (and Reprise is configured) push it, else hand it back for download / deep link.
    'POST /api/reprise/send': async (ctx) => {
      let program;
      if (ctx.body.programId) {
        need(ctx);
        const p = db.data.programs[ctx.body.programId];
        if (!p || p.userId !== ctx.user.id) throw new HttpError(404, 'Program not found');
        program = p;
      } else program = ctx.body.program;
      program = cleanProgram(program);
      if (Number.isInteger(ctx.body.day)) program = { ...program, days: program.days.slice(ctx.body.day, ctx.body.day + 1) };
      if (!program.days.some((d) => d.exercises.length)) throw bad('Nothing to send');
      const payload = reprise.toPayload(program);
      const tok = ctx.user?.reprise?.tokenEnc && db.unseal(ctx.user.reprise.tokenEnc);
      const deeplink = `${reprise.config().deeplink}?payload=${Buffer.from(JSON.stringify(payload)).toString('base64url')}`;
      if (!reprise.configured() || !tok) {
        return { sent: false, reason: !reprise.configured() ? 'not_configured' : !ctx.user ? 'not_signed_in' : 'not_linked', payload, deeplink: deeplink.length < 8000 ? deeplink : null };
      }
      try { const r = await reprise.send(tok, payload); return { sent: true, remote: r, payload }; }
      catch (e) {
        if (e.status === 401 || e.status === 403) { delete ctx.user.reprise; db.save(); throw new HttpError(401, 'Reprise session expired: link your account again'); }
        throw new HttpError(502, `Reprise: ${e.message}`);
      }
    },
    'GET /api/health': async () => ({ ok: true, search: !!process.env.PARALLEL_API_KEY, reprise: reprise.configured() }),
  };
  const need = (ctx) => { if (!ctx.user) throw new HttpError(401, 'Sign in to do that'); };

  const compiled = Object.entries(routes).map(([k, fn]) => {
    const [method, p] = k.split(' ');
    const keys = []; const re = new RegExp('^' + p.replace(/:(\w+)/g, (_, n) => { keys.push(n); return '([^/]+)'; }) + '$');
    return { method, re, keys, fn };
  });

  async function handleApi(req, res, url) {
    const cookies = auth.parseCookies(req.headers.cookie);
    res.https = req.headers['x-forwarded-proto'] === 'https';
    const ip = req.socket.remoteAddress || '';
    try {
      const r = compiled.find((x) => x.method === req.method && x.re.test(url.pathname));
      if (!r) throw new HttpError(404, 'Not found');
      if (req.method !== 'GET' && req.headers['x-sinew'] !== '1') throw new HttpError(403, 'Missing request header');
      if (url.pathname.startsWith('/api/auth/') && req.method === 'POST' && !url.pathname.endsWith('logout') && !authLimit(ip)) throw new HttpError(429, 'Too many attempts. Try again in a few minutes.');
      const m = url.pathname.match(r.re); const params = {}; r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      const body = req.method === 'GET' ? {} : await readJson(req);
      const token = cookies.sid;
      const out = await r.fn({ req, res, body, params, ip, token, user: auth.sessionUser(db, token) });
      send(res, 200, out);
    } catch (e) {
      if (!(e instanceof HttpError)) console.error(e);
      send(res, e.status || 500, { error: e instanceof HttpError ? e.message : 'Something went wrong' });
    }
  }

  const buildId = () => {
    let m = 0;
    const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else m = Math.max(m, fs.statSync(p).mtimeMs); } };
    try { walk(PUB); } catch { /* ignore */ }
    return Math.round(m).toString(36);
  };
  function serveStatic(req, res, url) {
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/sw.js') {
      const body = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8').replace(/__BUILD__/g, buildId());
      res.writeHead(200, { 'content-type': MIME['.js'], 'cache-control': 'no-cache', 'service-worker-allowed': '/' });
      return res.end(req.method === 'HEAD' ? undefined : body);
    }
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.normalize(path.join(PUB, rel));
    if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
      const ext = path.extname(file);
      res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', 'content-length': st.size, 'cache-control': ext === '.html' || ext === '.webmanifest' ? 'no-cache' : 'public, max-age=300' });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).pipe(res);
    });
  }

  const server = http.createServer((req, res) => {
    res.setHeader('content-security-policy', CSP);
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'same-origin');
    res.setHeader('x-frame-options', 'DENY');
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    serveStatic(req, res, url);
  });
  server.on('close', () => db.flush());
  return { server, db };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = +process.env.PORT || 3000;
  const { server, db } = createApp();
  server.listen(port, () => {
    console.log(`\n  Sinew running at http://localhost:${port}`);
    const lan = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => `http://${i.address}:${port}`);
    if (lan.length) console.log(`  On your phone (same Wi-Fi): ${lan.join('  ')}`);
    console.log(`  Parallel Search : ${process.env.PARALLEL_API_KEY ? 'live' : 'offline (set PARALLEL_API_KEY)'}`);
    console.log(`  Reprise API     : ${reprise.configured() ? reprise.config().base : 'not configured (export-only)'}\n`);
  });
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { db.flush(); process.exit(0); });
}
