// Reprise integration.
//
// Reprise's HTTP contract is configured through environment variables so you can point this at
// your real backend without touching code:
//   REPRISE_API_URL        base URL, e.g. https://api.reprise.app   (unset => file/deep-link export only)
//   REPRISE_LOGIN_PATH     POST {email,password} -> {token}          default /auth/login
//   REPRISE_IMPORT_PATH    POST workout payload (Bearer token)       default /v1/workouts/import
//   REPRISE_PROFILE_PATH   GET  profile (Bearer token)               default /v1/me
//   REPRISE_DEEPLINK       custom URL scheme used for app hand-off   default reprise://import
//
// The payload shape ("sinew.workout.v1") is documented in README.md. Adapt `toPayload`
// if Reprise expects different field names.
import { EXERCISE_MAP } from '../public/js/exercises.js';

const env = (k, d) => process.env[k] || d;
export const config = () => ({
  base: (process.env.REPRISE_API_URL || '').replace(/\/$/, ''),
  login: env('REPRISE_LOGIN_PATH', '/auth/login'),
  import: env('REPRISE_IMPORT_PATH', '/v1/workouts/import'),
  profile: env('REPRISE_PROFILE_PATH', '/v1/me'),
  deeplink: env('REPRISE_DEEPLINK', 'reprise://import'),
});
export const configured = () => !!config().base;

const parseReps = (r) => {
  const m = String(r).match(/(\d+)\s*[-–]\s*(\d+)|(\d+)/);
  if (!m) return { min: null, max: null };
  return m[3] ? { min: +m[3], max: +m[3] } : { min: +m[1], max: +m[2] };
};

export function toPayload({ name, notes, days }) {
  return {
    schema: 'sinew.workout.v1', source: 'sinew', exportedAt: new Date().toISOString(),
    name: String(name || 'Sinew workout').slice(0, 120), notes: notes || '',
    workouts: (days || []).map((d, i) => ({
      name: String(d.name || `Day ${i + 1}`).slice(0, 120), order: i + 1,
      exercises: (d.exercises || []).map((x, j) => {
        const e = EXERCISE_MAP[x.id];
        if (!e) return null;
        const reps = parseReps(x.reps);
        return {
          order: j + 1, externalId: e.id, name: e.name, category: e.cat,
          primaryMuscles: e.primary, secondaryMuscles: e.secondary, equipment: e.needs,
          notes: x.note || '',
          sets: Array.from({ length: Math.max(1, Math.min(10, +x.sets || 3)) }, () => ({
            repsMin: reps.min, repsMax: reps.max, targetWeight: null, restSeconds: +x.rest || null, rpe: x.rpe || null,
            durationSeconds: e.iso ? 30 : null,
          })),
        };
      }).filter(Boolean),
    })),
  };
}

async function call(path, { method = 'GET', body, token } = {}) {
  const { base } = config();
  const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 15000);
  try {
    const r = await fetch(base + path, {
      method, signal: ac.signal,
      headers: { 'content-type': 'application/json', accept: 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    let json = null; try { json = await r.json(); } catch { /* empty */ }
    if (!r.ok) { const err = new Error(json?.message || json?.error || `Reprise responded ${r.status}`); err.status = r.status; throw err; }
    return json || {};
  } finally { clearTimeout(to); }
}

export async function login(email, password) {
  const r = await call(config().login, { method: 'POST', body: { email, password } });
  const token = r.token || r.access_token || r.accessToken || r.data?.token;
  if (!token) throw new Error('Reprise login did not return a token');
  return { token, email: r.user?.email || email };
}
export const send = (token, payload) => call(config().import, { method: 'POST', body: payload, token });
export const pullProfile = (token) => call(config().profile, { token });

// Map whatever Reprise returns for a profile to Sinew profile fields (best-effort).
export function mapProfile(r) {
  const p = r?.profile || r?.user || r || {};
  const out = {};
  const goal = String(p.goal || p.primaryGoal || '').toLowerCase();
  if (/strength/.test(goal)) out.goal = 'strength'; else if (/fat|lose|cut/.test(goal)) out.goal = 'fat_loss';
  else if (/muscle|hyper|size|bulk/.test(goal)) out.goal = 'muscle'; else if (/endur/.test(goal)) out.goal = 'endurance';
  const lvl = String(p.experience || p.level || '').toLowerCase();
  if (/begin|novice/.test(lvl)) out.level = 'beginner'; else if (/inter/.test(lvl)) out.level = 'intermediate'; else if (/adv|expert/.test(lvl)) out.level = 'advanced';
  const d = +(p.daysPerWeek || p.days_per_week || p.trainingDays);
  if (d >= 1 && d <= 7) out.days = d;
  if (p.units === 'imperial' || p.units === 'metric') out.units = p.units;
  if (+p.weightKg) out.weightKg = +p.weightKg;
  if (+p.heightCm) out.heightCm = +p.heightCm;
  return out;
}
