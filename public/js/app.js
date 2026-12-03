import { EXERCISES, EXERCISE_MAP, CATEGORIES, EQUIPMENT, JOINTS } from './exercises.js';
import { MUSCLES, createRig, createAnatomy, Player } from './figure.js';
import { api } from './api.js';
import { h, $, clear, toast, showTip, hideTip, drawer, modal, closeLayer, icon } from './ui.js';

/* ------------------------------------------------------------------ state */
const ALL_EQUIP = ['bodyweight', 'dumbbell', 'barbell', 'bench', 'cable', 'machine', 'pullup_bar'];
const DEFAULT_PROFILE = { goal: 'muscle', level: 'intermediate', days: 4, minutes: 60, equipment: ALL_EQUIP, injuries: [], focus: [], units: 'metric' };
const GOALS = { muscle: 'Build muscle', strength: 'Get stronger', fat_loss: 'Lose fat', endurance: 'Endurance', general: 'General fitness' };
const LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

const S = {
  user: null, favorites: [], programs: [], reprise: { configured: false }, search: { live: false },
  guest: { ...DEFAULT_PROFILE, ...load('sinew.profile', {}) },
  tray: load('sinew.tray', []).filter((t) => EXERCISE_MAP[t.id]),
  thread: [], ctx: {}, current: load('sinew.current', null),
};
const profile = () => S.user?.profile || S.guest;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const muscleName = (id) => MUSCLES[id]?.label || id;
const rxFor = (ex, goal) => {
  if (ex.iso) return { sets: 3, reps: '30–45 s hold', rest: 60 };
  const c = ex.cmp;
  const t = { muscle: c ? [4, '6–10', 120] : [3, '10–15', 75], strength: c ? [5, '3–6', 180] : [3, '8–12', 90], fat_loss: c ? [3, '8–12', 75] : [3, '12–15', 45],
    endurance: [3, '15–20', 45], general: c ? [3, '8–12', 90] : [3, '10–15', 60] }[goal] || [3, '8–12', 90];
  return { sets: t[0], reps: t[1], rest: t[2] };
};

/* ------------------------------------------------------------------ animation loop */
const live = new Set();
let last = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
  if (!document.hidden) for (const p of live) p.tick(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
let timers = [];
let wake = null, wantWake = false;
async function keepAwake() { wantWake = true; try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch { /* not allowed */ } }
function releaseAwake() { wantWake = false; wake?.release?.().catch?.(() => {}); wake = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && wantWake) keepAwake(); });
function resetView() { live.clear(); timers.forEach(clearInterval); timers = []; hideTip(); releaseAwake(); }

function bestKey(ex) { let b = 0; ex.keys.forEach((k, i) => { if ((k.eff ?? 0) > (ex.keys[b].eff ?? 0)) b = i; }); return b; }
function thumb(ex) {
  const box = h('div', { class: 'thumb' });
  const rig = createRig(box, ex);
  const pl = new Player(rig, ex); pl.seekKey(bestKey(ex));
  return box;
}
const muscleChips = (ex, n = 3) => [...ex.primary.slice(0, n).map((m) => h('span', { class: 'chip p' }, muscleName(m))), ...ex.secondary.slice(0, Math.max(0, n - ex.primary.length)).map((m) => h('span', { class: 'chip s' }, muscleName(m)))];

/* ------------------------------------------------------------------ tray (ad-hoc workout) */
const syncTray = () => { save('sinew.tray', S.tray); $('#trayCount').textContent = S.tray.length; const c = $('#trayCount2'); c.textContent = S.tray.length || ''; c.dataset.n = S.tray.length; };
function addToTray(id) {
  if (S.tray.some((t) => t.id === id)) { toast('Already in your workout'); return; }
  S.tray.push({ id, ...rxFor(EXERCISE_MAP[id], profile().goal) }); syncTray(); toast(`Added ${EXERCISE_MAP[id].name}`);
}
const trayProgram = () => ({ name: 'My workout', days: [{ name: 'Workout', exercises: S.tray.map((t) => ({ id: t.id, sets: t.sets, reps: t.reps, rest: t.rest })) }] });
function openTray() {
  const body = h('div');
  const render = () => {
    clear(body);
    if (!S.tray.length) { body.append(h('p', { class: 'mono', style: { padding: '30px 0' } }, 'Nothing here yet. Use “Add to workout” on any exercise, then send the whole session to Reprise.')); return; }
    S.tray.forEach((t, i) => {
      const ex = EXERCISE_MAP[t.id];
      body.append(h('div', { class: 'tray-item' },
        h('div', { class: 'th' }, thumb(ex)),
        h('div', {}, h('a', { href: `#/exercise/${ex.id}`, onclick: closeLayer, style: { fontWeight: 600, textDecoration: 'none' } }, ex.name),
          h('div', { class: 'mini-in' },
            h('input', { type: 'number', min: 1, max: 10, value: t.sets, 'aria-label': `Sets for ${ex.name}`, onchange: (e) => { t.sets = Math.max(1, Math.min(10, +e.target.value || 3)); syncTray(); } }), h('span', {}, 'sets ×'),
            h('input', { type: 'text', value: t.reps, maxlength: 20, 'aria-label': `Reps for ${ex.name}`, onchange: (e) => { t.reps = e.target.value.slice(0, 20) || '8–12'; syncTray(); } }), h('span', {}, 'reps'))),
        h('button', { class: 'x', 'aria-label': `Remove ${ex.name}`, onclick: () => { S.tray.splice(i, 1); syncTray(); render(); } }, '✕')));
    });
  };
  render();
  drawer('Your workout', body, [
    h('button', { class: 'btn ember', onclick: () => { if (S.tray.length) sendToReprise(trayProgram()); } }, 'Send to Reprise'),
    h('button', { class: 'btn', onclick: () => saveProgram(trayProgram()) }, 'Save as program'),
    h('button', { class: 'btn ghost', onclick: () => { S.tray = []; syncTray(); render(); } }, 'Clear'),
  ]);
}

/* ------------------------------------------------------------------ Reprise send flow */
async function sendToReprise(program, day) {
  const m = modal('Send to Reprise', h('p', { class: 'thinking' }, h('i'), h('i'), h('i'), ' Preparing…'));
  try {
    const r = await api('POST', '/api/reprise/send', { program, day });
    const root = h('div');
    const files = h('div', { class: 'cta-row', style: { marginTop: '16px' } },
      h('button', { class: 'btn', onclick: () => download(r.payload) }, 'Download .json'),
      h('button', { class: 'btn', onclick: async () => { try { await navigator.clipboard.writeText(JSON.stringify(r.payload, null, 2)); toast('Copied to clipboard'); } catch { toast('Copy failed', true); } } }, 'Copy JSON'),
      r.deeplink ? h('a', { class: 'btn', href: r.deeplink }, 'Open in Reprise app') : null);
    const n = r.payload.workouts.reduce((t, w) => t + w.exercises.length, 0);
    if (r.sent) {
      root.append(h('p', {}, `✓ Sent ${n} exercise${n === 1 ? '' : 's'} across ${r.payload.workouts.length} workout${r.payload.workouts.length === 1 ? '' : 's'} to your Reprise account.`),
        h('p', { class: 'mono', style: { marginTop: '12px' } }, 'Open Reprise to start tracking. You can still export a copy:'), files);
    } else {
      const why = { not_configured: 'This Sinew server isn’t connected to a Reprise API yet, so I can’t push directly. Use one of the options below to move the workout over.',
        not_signed_in: 'Sign in and link your Reprise account to send workouts with one tap. For now, take it with you:',
        not_linked: 'Your Reprise account isn’t linked yet. Link it once and every workout can be sent with a tap. For now, take it with you:' }[r.reason];
      root.append(h('p', {}, why), files);
      if (r.reason === 'not_signed_in' || r.reason === 'not_linked') root.append(h('div', { class: 'cta-row', style: { marginTop: '12px' } }, h('a', { class: 'btn ember', href: '#/account', onclick: closeLayer }, r.reason === 'not_signed_in' ? 'Sign in' : 'Link Reprise')));
    }
    root.append(h('p', { class: 'mono', style: { marginTop: '16px' } }, `${r.payload.schema} · ${n} exercises`));
    m.querySelector('.thinking').replaceWith(root);
  } catch (e) {
    closeLayer(); toast(e.message, true);
    if (e.status === 401 && /expired/.test(e.message)) refreshMe();
  }
}
function download(payload) {
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })), download: `${payload.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.reprise.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function saveProgram(program) {
  if (!S.user) { toast('Sign in to save programs'); location.hash = '#/account'; closeLayer(); return; }
  try { const r = await api('POST', '/api/programs', { program }); S.programs.unshift(r.program); toast('Saved to your programs'); }
  catch (e) { toast(e.message, true); }
}

/* ------------------------------------------------------------------ shared renderers */
function programNode(p, opts = {}) {
  const el = h('div', { class: 'fade-in' });
  const total = p.days.reduce((t, d) => t + d.exercises.length, 0);
  el.append(h('div', { class: 'prog-head' },
    h('div', {}, h('div', { class: 'eyebrow' }, `${p.days.length} days · ${total} exercises`), h('h2', { style: { marginTop: '8px' } }, p.name)),
    h('div', { class: 'cta-row' },
      h('button', { class: 'btn ember', onclick: () => sendToReprise(opts.id ? { ...p } : p) }, 'Send all to Reprise'),
      opts.id ? null : h('button', { class: 'btn', onclick: () => saveProgram(p) }, 'Save'),
      opts.id ? h('button', { class: 'btn ghost', onclick: async () => { if (!confirm('Delete this program?')) return; try { await api('DELETE', `/api/programs/${opts.id}`); S.programs = S.programs.filter((x) => x.id !== opts.id); opts.onDelete?.(); } catch (e) { toast(e.message, true); } } }, 'Delete') : null,
      opts.full ? null : h('button', { class: 'btn ghost', onclick: () => { S.current = p; save('sinew.current', p); location.hash = '#/programs'; } }, 'Open'))));
  const days = h('div', { class: 'days' });
  p.days.forEach((d, di) => {
    days.append(h('div', { class: 'day' },
      h('div', { class: 'day-top' }, h('h3', {}, d.name.replace(/^Day \d+ · /, (m) => m.replace(' · ', ' — '))), h('span', { class: 'mono' }, d.minutes ? `~${d.minutes} min` : '')),
      d.exercises.map((x) => {
        const ex = EXERCISE_MAP[x.id];
        return h('div', { class: 'ex-row' }, h('div', { class: 'th' }, thumb(ex)),
          h('div', {}, h('a', { href: `#/exercise/${ex.id}` }, ex.name), h('div', { class: 'mus' }, ex.primary.map(muscleName).join(' · '))),
          h('div', { class: 'rx' }, `${x.sets} × ${x.reps}`, h('small', {}, `${x.rest}s rest${x.rpe ? ' · ' + x.rpe : ''}`)));
      }),
      h('div', { style: { display: 'flex', gap: '8px', marginTop: '12px' } },
        h('button', { class: 'btn sm', onclick: () => sendToReprise(p, di) }, 'Send this day'))));
  });
  el.append(days);
  if (p.notes?.length) el.append(h('div', { class: 'card notes' }, h('div', { class: 'eyebrow', style: { marginBottom: '8px' } }, 'How to run it'), h('ul', {}, p.notes.map((n) => h('li', {}, n)))));
  return el;
}

function replyNode(r) {
  const card = h('div', { class: 'card reply fade-in' });
  card.append(h('p', { class: 'lead' }, r.reply));
  if (r.kind === 'recommend') {
    if (r.items.length) {
      const picks = h('div', { class: 'picks' });
      r.items.forEach((it, i) => {
        const ex = EXERCISE_MAP[it.id];
        picks.append(h('div', { class: 'pick' },
          h('span', { class: 'rank' }, String(i + 1).padStart(2, '0')),
          thumb(ex),
          h('div', {}, h('h3', {}, h('a', { href: `#/exercise/${ex.id}` }, ex.name)), h('p', { class: 'why' }, it.why), h('div', { class: 'chips' }, muscleChips(ex, 3)),
            h('div', { class: 'row' }, h('a', { class: 'btn sm', href: `#/exercise/${ex.id}` }, 'See the form'), h('button', { class: 'btn sm', onclick: () => addToTray(ex.id) }, '+ Workout')))));
      });
      card.append(picks);
      card.append(h('div', { class: 'cta-row', style: { marginTop: '16px' } },
        h('button', { class: 'btn ember', onclick: () => { S.tray = r.items.map((it) => ({ id: it.id, ...rxFor(EXERCISE_MAP[it.id], profile().goal) })); syncTray(); sendToReprise(trayProgram()); } }, 'Send these to Reprise')));
    }
    if (r.skipped?.length) card.append(h('div', { class: 'note' }, 'Held back for your limitations: ', r.skipped.map((s) => `${s.name} (${s.because})`).join(' · ')));
  } else card.append(programNode(r.program, {}));
  if (r.search?.sources?.length) {
    card.append(h('div', { class: 'sub' }, h('h3', {}, 'Live research'), h('span', { class: 'mono' }, `via Parallel Search · ${r.search.sources.length} sources`)));
    card.append(h('div', { class: 'sources' }, r.search.sources.map((s) => h('a', { class: 'src', href: s.url, target: '_blank', rel: 'noopener noreferrer' }, h('span', { class: 'mono' }, s.host), h('b', {}, s.title || s.host), s.excerpt ? h('p', {}, s.excerpt) : null))));
  } else if (r.search && !r.search.live) {
    card.append(h('p', { class: 'mono', style: { marginTop: '18px' } }, `Live web research is off (${r.search.reason || 'no key'}). Recommendations above come from the built-in anatomy library.`));
  }
  if (r.followups?.length) card.append(h('div', { class: 'follow' }, r.followups.map((f) => h('button', { class: 'chip', onclick: () => ask(f) }, f))));
  return card;
}

/* ------------------------------------------------------------------ coach view */
const EXAMPLES = ['Build me a 4 day upper/lower plan', 'Best exercises for rear delts', 'Glute-focused plan, no barbell', '30 minute full-body plan at home', 'Leg day with bad knees', 'Bodyweight chest exercises'];
const FEATURED = ['back-squat', 'bench-press', 'pull-up', 'romanian-deadlift', 'overhead-press', 'hip-thrust', 'barbell-row', 'push-up'];
let threadEl = null;

async function ask(text) {
  text = String(text || '').trim();
  if (!text) return;
  if (location.hash !== '#/' && location.hash !== '') location.hash = '#/';
  const entry = { q: text, pending: true };
  S.thread.push(entry); renderThread();
  try {
    const r = await api('POST', '/api/coach', { message: text, ctx: S.ctx, profile: S.user ? undefined : S.guest });
    entry.r = r; S.ctx = r.ctx; if (r.program) { S.current = r.program; save('sinew.current', r.program); }
  } catch (e) { entry.err = !navigator.onLine || e instanceof TypeError ? 'I can’t reach the coach right now. You seem to be offline. The library and form guides still work without a connection.' : e.message; }
  entry.pending = false; renderThread(true);
}
function renderThread(scroll) {
  if (!threadEl) return;
  clear(threadEl);
  S.thread.forEach((t) => {
    threadEl.append(h('div', { class: 'msg-user' }, t.q));
    if (t.pending) threadEl.append(h('div', { class: 'card reply' }, h('div', { class: 'thinking' }, h('i'), h('i'), h('i'), 'Reading your profile and searching the web in parallel…')));
    else if (t.err) threadEl.append(h('div', { class: 'card reply' }, h('p', { class: 'lead' }, t.err)));
    else if (t.r) threadEl.append(replyNode(t.r));
  });
  if (scroll) threadEl.lastElementChild?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}
function profileSummary() {
  const p = profile();
  const eq = p.equipment.length >= 7 ? 'Full gym' : p.equipment.length <= 1 ? 'No equipment' : `${p.equipment.length - 1} equipment types`;
  return [GOALS[p.goal], LEVELS[p.level], `${p.days} days/wk`, `${p.minutes} min`, eq, p.injuries.length ? `Protecting: ${p.injuries.map((j) => JOINTS[j].toLowerCase()).join(', ')}` : null].filter(Boolean);
}

function viewCoach(root) {
  const ta = h('textarea', { rows: 1, placeholder: matchMedia('(max-width: 600px)').matches ? 'Ask for a plan or exercises…' : 'Ask for a program or exercises… “5 day push/pull/legs, I have bad shoulders”', 'aria-label': 'Ask Sinew', maxlength: 600 });
  const go = () => { const v = ta.value; ta.value = ''; ta.style.height = ''; ask(v); };
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; });
  const stageBox = h('div', { class: 'stage', style: { minHeight: '380px' } });
  const profileLine = h('div', { class: 'profile-line scroll' });
  const drawProfile = () => { clear(profileLine).append(h('span', { class: 'lbl' }, 'Tailored to'), ...profileSummary().map((s) => h('span', { class: 'chip' }, s)), h('button', { class: 'btn sm ghost', onclick: () => openProfile(drawProfile) }, 'Edit')); };
  drawProfile();
  root.append(
    h('section', { class: 'hero' },
      h('div', {},
        h('div', { class: 'eyebrow' }, 'Anatomical training guide'),
        h('h1', { style: { marginTop: '16px' } }, 'Train with ', h('em', {}, 'anatomical'), ' precision.'),
        h('p', { class: 'lead' }, 'Watch every rep on a living muscle map. See what works, how it moves and where it goes wrong. Then ask for a program built around you.'),
        h('div', { class: 'ask' }, ta, h('button', { class: 'btn ember', onclick: go }, 'Ask Sinew')),
        h('div', { class: 'examples' }, EXAMPLES.map((e) => h('button', { class: 'chip', onclick: () => ask(e) }, e))),
        profileLine,
        h('div', { class: 'profile-line hide-m' },
          h('span', { class: 'status-pill' + (S.search.live ? ' on' : ''), title: 'Parallel Search runs two research queries in parallel for each request' }, h('i'), S.search.live ? 'Live web research on' : 'Web research offline'),
          h('span', { class: 'status-pill' + (S.user ? ' on' : '') }, h('i'), S.user ? `Signed in as ${S.user.name}` : 'Guest · sign in to sync'),
          h('span', { class: 'status-pill' + (S.user?.reprise?.linked ? ' on' : '') }, h('i'), S.user?.reprise?.linked ? 'Reprise linked' : 'Reprise not linked'))),
      stageBox),
    h('section', { class: 'section' }, threadEl = h('div', { class: 'thread', 'aria-live': 'polite' })),
    h('section', { class: 'section' }, h('div', { class: 'how' },
      h('div', { class: 'card' }, h('div', { class: 'n' }, '01'), h('h3', {}, 'See the muscle work'), h('p', {}, 'Every exercise is an animated figure with the working muscles lit: ember for prime movers, gold for helpers, plus front and back anatomy maps.')),
      h('div', { class: 'card' }, h('div', { class: 'n' }, '02'), h('h3', {}, 'Ask in plain English'), h('p', {}, 'Programs and exercise picks are built from your goal, level, schedule, equipment and any joints to protect, backed by two live searches run in parallel.')),
      h('div', { class: 'card' }, h('div', { class: 'n' }, '03'), h('h3', {}, 'Track it in Reprise'), h('p', {}, 'Send a day, a program or a handpicked workout straight to your Reprise account, or export it as a file or deep link.')))));
  renderThread();

  // rotating hero figure
  let idx = 0;
  const showFeatured = () => {
    const ex = EXERCISE_MAP[FEATURED[idx++ % FEATURED.length]];
    clear(stageBox);
    const rig = createRig(stageBox, ex, { headroom: 105 }); const pl = new Player(rig, ex);
    if (reduce) pl.playing = false;
    live.clear(); live.add(pl);
    stageBox.prepend(
      h('div', { class: 'stage-tag' }, h('span', { class: 'mono' }, ex.cat.toUpperCase()), h('div', { class: 't' }, ex.name), h('a', { class: 'mono', href: `#/exercise/${ex.id}`, style: { textDecoration: 'none', color: 'var(--ember2)' } }, 'See the full breakdown →')),
      h('div', { class: 'stage-legend' }, ex.primary.map((m) => h('span', { class: 'chip p' }, muscleName(m))), ex.secondary.slice(0, 3).map((m) => h('span', { class: 'chip s' }, muscleName(m)))));
  };
  showFeatured();
  if (!reduce) timers.push(setInterval(showFeatured, 11000));
}

/* ------------------------------------------------------------------ library */
const F = { q: '', cat: null, equip: new Set(), level: null, muscle: null, fav: false, side: 'front' };
function viewLibrary(root) {
  const grid = h('div', { class: 'grid' }), count = h('div', { class: 'mono' });
  const atlasWrap = h('div', { class: 'atlas-wrap' });
  let atlas;
  const drawAtlas = () => {
    clear(atlasWrap); atlas = createAnatomy(atlasWrap, F.side);
    atlas.focus(F.muscle);
    atlas.hover((m, e) => { if (m) showTip(e, muscleName(m), MUSCLES[m].info); else hideTip(); });
    atlas.click((m) => { F.muscle = F.muscle === m ? null : m; refresh(); atlas.focus(F.muscle); });
  };
  const chipRow = (items, isOn, toggle) => h('div', { class: 'chips' }, items.map(([k, label]) => h('button', { class: 'chip', 'aria-pressed': String(isOn(k)), onclick: (e) => { toggle(k); e.currentTarget.parentElement.replaceWith(chipRow(items, isOn, toggle)); refresh(); } }, label)));
  const active = h('div', { class: 'chips' });
  function refresh() {
    clear(active);
    if (F.muscle) active.append(h('button', { class: 'chip on', onclick: () => { F.muscle = null; atlas.focus(null); refresh(); } }, `${muscleName(F.muscle)} ✕`));
    const list = EXERCISES.filter((e) => {
      if (F.q && !(e.name + ' ' + e.cat + ' ' + e.primary.map(muscleName).join(' ')).toLowerCase().includes(F.q.toLowerCase())) return false;
      if (F.cat && e.cat !== F.cat) return false;
      if (F.level && e.lvl !== F.level) return false;
      if (F.equip.size && !e.needs.every((n) => F.equip.has(n))) return false;
      if (F.muscle && !e.primary.includes(F.muscle) && !e.secondary.includes(F.muscle)) return false;
      if (F.fav && !S.favorites.includes(e.id)) return false;
      return true;
    }).sort((a, b) => (F.muscle ? (b.primary.includes(F.muscle) - a.primary.includes(F.muscle)) : 0) || a.name.localeCompare(b.name));
    count.textContent = `${list.length} exercise${list.length === 1 ? '' : 's'}`;
    clear(grid);
    if (!list.length) grid.append(h('div', { class: 'empty', style: { gridColumn: '1/-1' } }, 'No exercises match those filters. Try removing one.'));
    for (const ex of list) grid.append(exCard(ex));
  }
  const search = h('input', { type: 'text', placeholder: 'Search exercises or muscles…', 'aria-label': 'Search exercises', value: F.q, oninput: (e) => { F.q = e.target.value; refresh(); } });
  const levelItems = [[1, 'Beginner'], [2, 'Intermediate'], [3, 'Advanced']];
  root.append(
    h('div', { class: 'page-head' }, h('div', { class: 'eyebrow' }, `${EXERCISES.length} exercises`), h('h2', { style: { marginTop: '10px' } }, 'The ', h('em', {}, 'library')), h('p', {}, 'Tap a muscle on the anatomy map to find everything that trains it, or filter by what you have and how experienced you are.')),
    h('div', { class: 'lib' },
      h('aside', {},
        h('details', { class: 'card atlas-box', open: !matchMedia('(max-width: 980px)').matches },
          h('summary', {}, h('span', { class: 'lbl' }, 'Muscle map · tap to filter'),
            h('div', { class: 'seg', role: 'group', 'aria-label': 'View', onclick: (e) => e.stopPropagation() }, ['front', 'back'].map((s) => h('button', { 'aria-pressed': String(F.side === s), onclick: (e) => { F.side = s; e.currentTarget.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); drawAtlas(); } }, s[0].toUpperCase() + s.slice(1))))),
          atlasWrap),
        h('div', { class: 'field' }, h('label', { for: 'q' }, 'Search'), search)),
      h('div', {},
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' } },
          chipRow([[null, 'All'], ...CATEGORIES.map((c) => [c, c])], (k) => F.cat === k, (k) => { F.cat = k; }),
          h('div', { style: { display: 'flex', gap: '24px', flexWrap: 'wrap' } },
            h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Equipment I have'), chipRow(Object.entries(EQUIPMENT).filter(([k]) => k !== 'bodyweight'), (k) => F.equip.has(k), (k) => { F.equip.has(k) ? F.equip.delete(k) : F.equip.add(k); })),
            h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Level'), chipRow([[null, 'Any'], ...levelItems], (k) => F.level === k, (k) => { F.level = k; })),
            S.user ? h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Saved'), chipRow([[false, 'All'], [true, '♥ Favourites']], (k) => F.fav === k, (k) => { F.fav = k; })) : null),
          h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' } }, count, active)),
        grid)));
  drawAtlas(); refresh();
}
function exCard(ex) {
  const fav = S.user ? h('button', { class: 'fav', 'aria-label': 'Favourite', 'aria-pressed': String(S.favorites.includes(ex.id)), onclick: async (e) => { e.preventDefault(); e.stopPropagation(); const b = e.currentTarget; try { const r = await api('POST', `/api/favorites/${ex.id}`); S.favorites = r.favorites; b.setAttribute('aria-pressed', String(S.favorites.includes(ex.id))); } catch (er) { toast(er.message, true); } } }, icon.heart()) : null;
  return h('div', { style: { position: 'relative' } }, fav, h('a', { class: 'ex-card', href: `#/exercise/${ex.id}` }, thumb(ex),
    h('div', { class: 'body' }, h('div', { class: 'cat' }, ex.cat), h('h3', { style: { margin: '6px 0 0' } }, ex.name), h('div', { class: 'chips' }, muscleChips(ex, 3)))));
}

/* ------------------------------------------------------------------ exercise detail */
function viewExercise(root, id) {
  const ex = EXERCISE_MAP[id];
  if (!ex) { root.append(h('div', { class: 'page-head' }, h('h2', {}, 'Exercise not found'), h('p', {}, h('a', { href: '#/library' }, 'Back to the library')))); return; }
  document.title = `${ex.name} — Sinew`;
  const stage = h('div', { class: 'stage stage-main' });
  const rig = createRig(stage, ex, { headroom: 85 });
  const pl = new Player(rig, ex);
  if (reduce) pl.playing = false;
  live.add(pl); keepAwake();
  stage.prepend(h('div', { class: 'stage-tag' }, h('span', { class: 'mono' }, 'SIDE VIEW · LIVE'), h('div', { class: 't' }, 'Form & muscle activation')),
    h('div', { class: 'stage-legend' }, h('span', { class: 'chip p' }, h('span', { class: 'dot p' }), 'Prime mover'), h('span', { class: 'chip s' }, h('span', { class: 'dot s' }), 'Assisting')));

  // player controls
  const capK = h('span', { class: 'k' }), capC = h('span', { class: 'c' });
  const range = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Scrub through the movement' });
  const ticks = h('div', { class: 'ticks' });
  const playBtn = h('button', { class: 'btn sm', 'aria-label': 'Play or pause' }, reduce ? '▶ Play' : '❚❚ Pause');
  const keyBtns = h('div', { class: 'kbtns' });
  let lastKey = -1;
  pl.keys.forEach((k, i) => {
    const seg = pl.tl.find((s) => s.type === 'hold' && s.key === i);
    ticks.append(h('i', { style: { position: 'absolute', left: (seg.t0 / pl.total * 100) + '%', top: '-4px', width: '2px', height: '12px', background: 'rgba(255,255,255,.4)', borderRadius: '2px' } }));
    keyBtns.append(h('button', { class: 'chip', onclick: () => { pl.playing = false; setPlay(); pl.seekKey(i); } }, `${i + 1}. ${k.n}`));
  });
  const setPlay = () => { playBtn.textContent = pl.playing ? '❚❚ Pause' : '▶ Play'; };
  playBtn.onclick = () => { pl.playing = !pl.playing; setPlay(); };
  range.addEventListener('input', () => { pl.playing = false; setPlay(); pl.seek(range.value / 1000); });
  pl.onframe = (s, frac) => {
    if (s.key !== lastKey) { lastKey = s.key; const k = pl.keys[s.key]; capK.textContent = k.n; capC.textContent = k.cue || ''; }
    if (pl.playing) { range.value = Math.round(frac * 1000); }
    range.style.setProperty('--p', (range.value / 10) + '%');
  };
  const speed = h('select', { 'aria-label': 'Playback speed', style: { width: 'auto', padding: '6px 30px 6px 12px', fontSize: '13px' }, onchange: (e) => { pl.speed = +e.target.value; } },
    [[0.5, '0.5× slow'], [1, '1× normal'], [1.5, '1.5×']].map(([v, l]) => h('option', { value: v, selected: v === 1 }, l)));
  pl.render();
  stage.append(h('div', { class: 'player' }, h('div', { class: 'caption', 'aria-live': 'off' }, capK, capC), h('div', { class: 'scrub' }, ticks, range), h('div', { class: 'ctrls' }, playBtn, keyBtns, h('span', { class: 'sp' }), speed)));

  // anatomy
  const pair = h('div', { class: 'atlas-pair' });
  const role = (m) => (ex.primary.includes(m) ? 'Prime mover' : ex.secondary.includes(m) ? 'Assists the movement' : MUSCLES[m].group);
  for (const v of ['front', 'back']) {
    const box = h('div'); pair.append(box);
    const a = createAnatomy(box, v); a.set(ex.primary, ex.secondary);
    a.hover((m, e) => { if (m) showTip(e, muscleName(m), `${role(m)} — ${MUSCLES[m].info}`); else hideTip(); });
    a.click((m) => { F.muscle = m; location.hash = '#/library'; });
  }
  const bars = h('div', { class: 'card act-list' }, h('span', { class: 'lbl' }, 'Muscle activation'),
    [...ex.primary.map((m) => [m, 100, 'p']), ...ex.secondary.map((m) => [m, 42, 's'])].map(([m, w, c]) =>
      h('div', { class: 'bar ' + c, title: MUSCLES[m].info }, h('span', { class: 'mn' }, h('span', { class: 'dot ' + c }), muscleName(m)), h('div', { class: 'trk' }, h('i', { style: { width: w + '%' } })))));

  const rows = rxRows(ex);
  const fav = S.user ? h('button', { class: 'btn', 'aria-pressed': String(S.favorites.includes(ex.id)), onclick: async (e) => { try { const r = await api('POST', `/api/favorites/${ex.id}`); S.favorites = r.favorites; e.currentTarget.textContent = S.favorites.includes(ex.id) ? '♥ Saved' : '♡ Favourite'; } catch (er) { toast(er.message, true); } } }, S.favorites.includes(ex.id) ? '♥ Saved' : '♡ Favourite') : null;

  root.append(
    h('div', { class: 'crumbs' }, h('a', { href: '#/library' }, 'LIBRARY'), ' / ', ex.cat.toUpperCase()),
    h('div', { class: 'ex-head' }, h('div', {}, h('h1', {}, ex.name), h('p', {}, ex.summary),
      h('div', { class: 'chips', style: { marginTop: '16px' } }, h('span', { class: 'chip' }, ['', 'Beginner', 'Intermediate', 'Advanced'][ex.lvl]), h('span', { class: 'chip' }, ex.cmp ? 'Compound' : 'Isolation'),
        ex.needs.length ? ex.needs.map((n) => h('span', { class: 'chip' }, EQUIPMENT[n])) : h('span', { class: 'chip' }, 'No equipment'),
        ex.stress.length ? h('span', { class: 'chip', title: 'Joints that carry load in this movement' }, 'Loads: ' + ex.stress.map((j) => JOINTS[j].toLowerCase()).join(', ')) : null)),
      h('div', { class: 'cta-row' }, h('button', { class: 'btn ember', onclick: () => sendToReprise({ name: ex.name, days: [{ name: ex.name, exercises: [{ id: ex.id, ...rxFor(ex, profile().goal) }] }] }) }, 'Send to Reprise'), h('button', { class: 'btn', onclick: () => addToTray(ex.id) }, '+ Add to workout'), fav)),
    h('div', { class: 'detail' }, stage, h('div', { class: 'side-col' }, h('div', { class: 'card' }, pair), bars)),
    h('div', { class: 'cols' },
      h('div', { class: 'card panel' }, h('h2', {}, 'How to do it'), h('ol', { class: 'steps' }, ex.steps.map((s) => h('li', {}, s))),
        h('div', { style: { marginTop: '24px' } }, h('span', { class: 'lbl' }, 'Cues to repeat in your head'), h('div', { class: 'chips cue-chips', style: { marginTop: '10px' } }, ex.cues.map((c) => h('span', { class: 'chip' }, c))))),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '20px' } },
        h('div', { class: 'card panel' }, h('h2', {}, 'Common mistakes'), ex.mistakes.map(([t, fix]) => h('details', { class: 'mist' }, h('summary', {}, t), h('p', {}, h('b', { style: { color: 'var(--teal)' } }, 'Fix: '), fix)))),
        h('div', { class: 'card panel' }, h('h2', {}, 'Programming'),
          h('table', { class: 'rx-table' }, h('thead', {}, h('tr', {}, ['Goal', 'Sets × reps', 'Rest'].map((t) => h('th', {}, t)))), h('tbody', {}, rows)),
          h('div', { class: 'facts' }, h('div', { class: 'fact' }, h('span', { class: 'lbl' }, 'Tempo'), h('div', { class: 'tempo' }, ex.tempo), h('div', { class: 'mono', style: { marginTop: '4px' } }, 'down · pause · up · top')),
            h('div', { class: 'fact' }, h('span', { class: 'lbl' }, 'Breathing'), h('p', { style: { fontSize: '13.5px', color: 'var(--soft)', marginTop: '6px' } }, ex.breathe))),
          ex.tips ? h('div', { class: 'note' }, h('b', {}, 'Coach’s tip: '), ex.tips) : null))),
    ex.alt?.length ? h('div', { class: 'section' }, h('h2', { style: { marginBottom: '18px' } }, 'Swap it for'), h('div', { class: 'grid' }, ex.alt.map((a) => exCard(EXERCISE_MAP[a])))) : null);
}
function rxRows(ex) {
  const iso = !ex.cmp;
  const rows = ex.iso ? [['Any goal', '3 × 30–45 s hold', '60 s']] : [
    ['Strength', iso ? '3 × 8–12' : '5 × 3–6', iso ? '90 s' : '3 min'],
    ['Muscle growth', iso ? '3 × 10–15' : '4 × 6–10', iso ? '75 s' : '2 min'],
    ['Endurance / fat loss', '3 × 12–20', '45–60 s']];
  return rows.map((r) => h('tr', {}, r.map((c, i) => h('td', { style: i === 0 ? { fontWeight: 600 } : {} }, c))));
}

/* ------------------------------------------------------------------ programs */
function viewPrograms(root) {
  root.append(h('div', { class: 'page-head' }, h('div', { class: 'eyebrow' }, 'Your training'), h('h2', { style: { marginTop: '10px' } }, 'Programs')));
  const body = h('div', { class: 'section' });
  root.append(body);
  const draw = () => {
    clear(body);
    if (S.current) body.append(h('div', { class: 'eyebrow', style: { marginBottom: '6px' } }, 'Latest from the coach'), programNode(S.current, { full: true }));
    else body.append(h('div', { class: 'empty' }, 'Nothing generated yet. ', h('a', { href: '#/' }, 'Ask the coach for a program'), '.'));
    if (S.user) {
      body.append(h('h2', { style: { marginTop: '56px' } }, 'Saved programs'));
      if (!S.programs.length) body.append(h('p', { class: 'mono', style: { marginTop: '12px' } }, 'No saved programs yet. Press Save on any program.'));
      S.programs.forEach((p) => body.append(h('div', { style: { marginTop: '28px', paddingTop: '8px', borderTop: '1px solid var(--line)' } }, programNode(p, { id: p.id, full: true, onDelete: draw }))));
    } else {
      body.append(h('div', { class: 'note', style: { marginTop: '40px' } }, h('a', { href: '#/account' }, 'Sign in'), ' to save programs and keep them across devices.'));
    }
  };
  draw();
}

/* ------------------------------------------------------------------ profile form + account */
function profileForm(p, onSave, { compact = false } = {}) {
  const v = { ...p, equipment: [...p.equipment], injuries: [...p.injuries], focus: [...p.focus] };
  const sel = (label, key, opts, num) => h('div', { class: 'field' }, h('label', {}, label),
    h('select', { onchange: (e) => { v[key] = num ? +e.target.value : e.target.value; } }, Object.entries(opts).map(([k, l]) => h('option', { value: k, selected: String(v[key]) === String(k) }, l))));
  const toggles = (label, key, items, always) => h('div', { class: 'field' }, h('span', { class: 'lbl' }, label),
    h('div', { class: 'toggles' }, items.map(([k, l]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(v[key].includes(k)), disabled: always === k, onclick: (e) => { const i = v[key].indexOf(k); i >= 0 ? v[key].splice(i, 1) : v[key].push(k); e.currentTarget.setAttribute('aria-pressed', String(v[key].includes(k))); } }, l))));
  const num = (label, key, min, max, ph) => h('div', { class: 'field' }, h('label', {}, label), h('input', { type: 'number', min, max, placeholder: ph, value: v[key] ?? '', onchange: (e) => { v[key] = e.target.value ? +e.target.value : undefined; } }));
  const f = h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); onSave(v); } },
    h('div', { class: 'two' }, sel('Goal', 'goal', GOALS), sel('Experience', 'level', LEVELS)),
    h('div', { class: 'two' }, sel('Days per week', 'days', { 2: '2', 3: '3', 4: '4', 5: '5', 6: '6' }, true), sel('Session length', 'minutes', { 30: '30 min', 45: '45 min', 60: '60 min', 75: '75 min', 90: '90 min' }, true)),
    toggles('Equipment I have', 'equipment', Object.entries(EQUIPMENT), 'bodyweight'),
    toggles('Protect these joints', 'injuries', Object.entries(JOINTS)),
    toggles('Muscles to prioritise', 'focus', ['chest', 'lats', 'traps', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'abs', 'glutes', 'quads', 'hamstrings', 'calves'].map((m) => [m, muscleName(m)])),
    compact ? null : h('div', { class: 'two' }, num('Height (cm)', 'heightCm', 100, 250, 'optional'), num('Weight (kg)', 'weightKg', 30, 300, 'optional')),
    h('button', { class: 'btn ember', type: 'submit' }, 'Save profile'));
  return f;
}
async function saveProfile(v, done) {
  if (S.user) {
    try { const r = await api('PUT', '/api/profile', { profile: v }); S.user = r.user; toast('Profile saved'); done?.(); } catch (e) { toast(e.message, true); }
  } else { S.guest = { ...DEFAULT_PROFILE, ...v }; save('sinew.profile', S.guest); toast('Profile saved on this device'); done?.(); }
}
function openProfile(after) {
  modal('Tailor Sinew to you', h('div', {}, h('p', {}, S.user ? 'Saved to your account.' : 'Saved on this device. Create an account to sync it.'), profileForm(profile(), (v) => saveProfile(v, () => { closeLayer(); after?.(); }), { compact: true })));
}

function viewAccount(root) {
  root.append(h('div', { class: 'page-head' }, h('div', { class: 'eyebrow' }, 'Account'), h('h2', { style: { marginTop: '10px' } }, S.user ? `Hi, ${S.user.name}` : 'Sign in to ', S.user ? null : h('em', {}, 'personalise'))));
  if (!S.user) return accountSignedOut(root);
  const rep = h('div', { class: 'card rep-card' });
  const drawRep = () => {
    clear(rep);
    const R = S.reprise;
    rep.append(h('div', { class: 'rep-logo' }, h('i', {}, 'R'), 'Reprise'));
    if (!R.configured) {
      rep.append(h('p', { style: { color: 'var(--soft)' } }, 'This Sinew server isn’t connected to a Reprise API yet. Ask your admin to set REPRISE_API_URL (see the README). Until then you can still export any workout as a file or an app deep link.'));
    } else if (R.linked) {
      rep.append(h('div', { class: 'kv' }, h('span', {}, 'Status'), h('span', { style: { color: 'var(--teal)' } }, '● Linked')), h('div', { class: 'kv' }, h('span', {}, 'Account'), h('span', {}, R.email || '—')),
        h('div', { class: 'cta-row' },
          h('button', { class: 'btn', onclick: async (e) => { e.currentTarget.disabled = true; try { const r = await api('POST', '/api/reprise/pull', {}); S.user = r.user; toast(r.imported.length ? `Imported ${r.imported.join(', ')} from Reprise` : 'Nothing new to import'); render(); } catch (er) { toast(er.message, true); e.currentTarget.disabled = false; } } }, 'Sync profile from Reprise'),
          h('button', { class: 'btn ghost', onclick: async () => { await api('POST', '/api/reprise/unlink', {}); S.reprise = { ...S.reprise, linked: false, email: null }; toast('Unlinked'); drawRep(); } }, 'Unlink')));
    } else {
      let mode = 'login'; const email = h('input', { type: 'email', autocomplete: 'username', 'aria-label': 'Reprise email' }), pw = h('input', { type: 'password', autocomplete: 'current-password', 'aria-label': 'Reprise password' }), tok = h('input', { type: 'password', 'aria-label': 'Reprise access token', placeholder: 'Paste access token' });
      const err = h('div', { class: 'err', role: 'alert' });
      rep.append(h('p', { style: { color: 'var(--soft)' } }, 'Link your Reprise account to send workouts and programs with one tap, and pull your goal and schedule into Sinew.'),
        h('form', { class: 'form', style: { padding: 0 }, onsubmit: async (e) => { e.preventDefault(); err.textContent = ''; try { const r = await api('POST', '/api/reprise/link', mode === 'login' ? { email: email.value, password: pw.value } : { token: tok.value }); S.reprise = { ...S.reprise, ...r.reprise }; S.user.reprise = r.reprise; toast('Reprise linked'); drawRep(); } catch (er) { err.textContent = er.message; } } },
          h('div', { class: 'field' }, h('label', {}, 'Reprise email'), email), h('div', { class: 'field' }, h('label', {}, 'Reprise password'), pw),
          h('details', {}, h('summary', { style: { cursor: 'pointer', color: 'var(--mute)', fontSize: '14px' }, onclick: () => { mode = mode === 'login' ? 'token' : 'login'; } }, 'Use an access token instead'), h('div', { class: 'field', style: { marginTop: '10px' } }, tok)),
          err, h('button', { class: 'btn ember', type: 'submit' }, 'Link Reprise'),
          h('p', { class: 'mono' }, 'Your Reprise password is sent once to Reprise to get a token, and is never stored. The token is encrypted at rest.')));
    }
  };
  const form = h('div', { class: 'card' });
  const render = () => { clear(form).append(profileForm(S.user.profile, (v) => saveProfile(v, render))); };
  render(); drawRep();
  root.append(h('div', { class: 'acct' }, h('div', {}, h('h3', { style: { margin: '0 0 12px' } }, 'Your training profile'), form),
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: '20px' } }, rep,
      h('div', { class: 'card rep-card' }, h('h3', {}, 'Account'), h('div', { class: 'kv' }, h('span', {}, 'Email'), h('span', {}, S.user.email)), h('div', { class: 'kv' }, h('span', {}, 'Saved programs'), h('span', {}, String(S.programs.length))),
        h('div', { class: 'cta-row' }, h('button', { class: 'btn', onclick: async () => { await api('POST', '/api/auth/logout', {}); S.user = null; S.programs = []; S.favorites = []; S.reprise = { configured: S.reprise.configured }; updateAcct(); toast('Signed out'); location.hash = '#/'; } }, 'Sign out'))))));
}
function accountSignedOut(root) {
  let mode = 'in';
  const box = h('div', { class: 'card' });
  const draw = () => {
    clear(box);
    const name = h('input', { type: 'text', autocomplete: 'name', maxlength: 60, 'aria-label': 'Name' }), email = h('input', { type: 'email', autocomplete: 'email', required: true, 'aria-label': 'Email' }), pw = h('input', { type: 'password', autocomplete: mode === 'in' ? 'current-password' : 'new-password', required: true, minlength: mode === 'in' ? 1 : 8, 'aria-label': 'Password' });
    const err = h('div', { class: 'err', role: 'alert' });
    box.append(h('form', { class: 'form', onsubmit: async (e) => {
      e.preventDefault(); err.textContent = '';
      try {
        const r = await api('POST', mode === 'in' ? '/api/auth/login' : '/api/auth/register', mode === 'in' ? { email: email.value, password: pw.value } : { name: name.value, email: email.value, password: pw.value, profile: S.guest });
        await refreshMe(); toast(mode === 'in' ? `Welcome back, ${r.user.name}` : 'Account created'); location.hash = '#/';
      } catch (er) { err.textContent = er.message; }
    } },
    h('div', { class: 'tabs' }, h('div', { class: 'seg', role: 'tablist' }, [['in', 'Sign in'], ['up', 'Create account']].map(([k, l]) => h('button', { type: 'button', role: 'tab', 'aria-pressed': String(mode === k), onclick: () => { mode = k; draw(); } }, l)))),
    mode === 'up' ? h('div', { class: 'field' }, h('label', {}, 'Name'), name) : null,
    h('div', { class: 'field' }, h('label', {}, 'Email'), email), h('div', { class: 'field' }, h('label', {}, 'Password'), pw, mode === 'up' ? h('span', { class: 'mono' }, 'At least 8 characters') : null),
    err, h('button', { class: 'btn ember', type: 'submit' }, mode === 'in' ? 'Sign in' : 'Create account')));
  };
  draw();
  root.append(h('div', { class: 'acct' }, box,
    h('div', { class: 'card panel' }, h('h2', {}, 'Why create an account?'), h('ol', { class: 'steps' },
      h('li', {}, 'Your goal, level, schedule, equipment and limitations tailor every answer the coach gives.'),
      h('li', {}, 'Save programs and favourite exercises and have them on every device.'),
      h('li', {}, 'Link Reprise to send workouts to your tracker and pull your profile back in.')),
      h('p', { class: 'mono', style: { marginTop: '20px' } }, 'Passwords are hashed with scrypt. Only generic training terms (never your name or email) are used for web searches.'))));
}

/* ------------------------------------------------------------------ boot / router */
function updateAcct() {
  const b = $('#acctBtn');
  b.textContent = S.user ? S.user.name.split(' ')[0] : 'Sign in';
  b.className = 'btn ' + (S.user ? 'ghost' : 'solid');
  $('#acctTabLbl').textContent = S.user ? S.user.name.split(' ')[0].slice(0, 9) : 'Sign in';
}
async function refreshMe() {
  try {
    const r = await api('GET', '/api/me');
    S.user = r.user; S.favorites = r.favorites || []; S.programs = r.programs || []; S.reprise = r.reprise || { configured: false }; S.search = r.search || { live: false };
  } catch { /* offline */ }
  updateAcct();
}
function route() {
  resetView(); closeLayer();
  const view = $('#view'); clear(view);
  const hash = location.hash.replace(/^#/, '') || '/';
  const [, a, b] = hash.split('/');
  document.title = 'Sinew — the anatomy of training';
  const nav = { '': 'coach', library: 'library', exercise: 'library', programs: 'programs', account: 'account', ask: 'coach' }[a || ''];
  document.querySelectorAll('[data-nav]').forEach((n) => (n.dataset.nav === nav ? n.setAttribute('aria-current', 'page') : n.removeAttribute('aria-current')));
  if (!a || a === 'ask') { viewCoach(view); if (a === 'ask') requestAnimationFrame(() => $('.ask textarea')?.focus()); }
  else if (a === 'library') viewLibrary(view);
  else if (a === 'exercise') viewExercise(view, decodeURIComponent(b || ''));
  else if (a === 'programs') viewPrograms(view);
  else if (a === 'account') viewAccount(view);
  else view.append(h('div', { class: 'page-head' }, h('h2', {}, 'Page not found'), h('p', {}, h('a', { href: '#/' }, 'Go home'))));
  window.scrollTo(0, 0);
}
/* ---- installable app (PWA) ---- */
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installBtn = $('#installBtn');
let deferredInstall = null;
function iosHelp() {
  modal('Add Sinew to your Home Screen', h('div', {},
    h('ol', { class: 'steps' },
      h('li', {}, 'Tap the Share button (the square with an arrow) in Safari’s toolbar.'),
      h('li', {}, 'Scroll down and tap “Add to Home Screen”.'),
      h('li', {}, 'Tap Add. Sinew now opens full-screen from its own icon.')),
    h('p', { class: 'mono', style: { marginTop: '16px' } }, 'Not seeing it? Open this page in Safari first.')));
}
if (!standalone) {
  if (isIOS) installBtn.hidden = false;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; installBtn.hidden = false; });
  installBtn.addEventListener('click', async () => {
    if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice.catch(() => {}); deferredInstall = null; installBtn.hidden = true; }
    else if (isIOS) iosHelp();
  });
}
addEventListener('appinstalled', () => { installBtn.hidden = true; toast('Sinew installed'); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('/sw.js').catch(() => {});
const offlineBar = h('div', { class: 'offline-bar', role: 'status', hidden: true }, 'Offline: form guides still work, the coach needs a connection');
document.body.prepend(offlineBar);
const syncOnline = () => { offlineBar.hidden = navigator.onLine; };
addEventListener('online', syncOnline); addEventListener('offline', syncOnline); syncOnline();

$('#trayBtn').addEventListener('click', openTray);
$('#trayBtn2').addEventListener('click', openTray);
addEventListener('hashchange', route);
syncTray();
await refreshMe();
route();
