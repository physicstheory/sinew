// The Sinew coach: understands a request in plain English, merges it with the user's
// profile, then picks exercises / builds a program from the library.
import { EXERCISES, EXERCISE_MAP, MUSCLE_SYNONYMS, GROUP_SYNONYMS, JOINTS } from '../public/js/exercises.js';

const MUSCLE_LABEL = {
  chest: 'chest', front_delts: 'front delts', side_delts: 'side delts', rear_delts: 'rear delts', rotator_cuff: 'rotator cuff',
  traps: 'traps', lats: 'lats', lower_back: 'lower back', biceps: 'biceps', triceps: 'triceps', forearms: 'forearms', abs: 'abs',
  obliques: 'obliques', glutes: 'glutes', quads: 'quads', hamstrings: 'hamstrings', adductors: 'adductors', hip_flexors: 'hip flexors', calves: 'calves',
};
const GOAL_LABEL = { muscle: 'muscle-building', strength: 'strength', fat_loss: 'fat-loss', endurance: 'endurance', general: 'general fitness' };
const LEVEL_N = { beginner: 1, intermediate: 2, advanced: 3 };
const ALL_EQUIP = ['bodyweight', 'dumbbell', 'barbell', 'bench', 'cable', 'machine', 'pullup_bar'];

export const DEFAULT_PROFILE = {
  goal: 'muscle', level: 'intermediate', days: 4, minutes: 60, equipment: ALL_EQUIP, injuries: [], focus: [], units: 'metric',
};

const has = (t, re) => re.test(t);
const wordRe = (w) => new RegExp(`(^|[^a-z])${w.replace(/[-\s]/g, '[-\\s]?')}([^a-z]|$)`, 'i');
const NUM_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };

export function sanitizeProfile(p = {}) {
  const out = { ...DEFAULT_PROFILE };
  if (['muscle', 'strength', 'fat_loss', 'endurance', 'general'].includes(p.goal)) out.goal = p.goal;
  if (LEVEL_N[p.level]) out.level = p.level;
  const d = Math.round(+p.days); if (d >= 1 && d <= 7) out.days = d;
  const m = Math.round(+p.minutes); if (m >= 15 && m <= 180) out.minutes = m;
  if (Array.isArray(p.equipment)) { const e = p.equipment.filter((x) => ALL_EQUIP.includes(x)); if (e.length) out.equipment = [...new Set(['bodyweight', ...e])]; }
  if (Array.isArray(p.injuries)) out.injuries = p.injuries.filter((x) => x in JOINTS);
  if (Array.isArray(p.focus)) out.focus = p.focus.filter((x) => x in MUSCLE_LABEL);
  if (['metric', 'imperial'].includes(p.units)) out.units = p.units;
  for (const k of ['weightKg', 'heightCm', 'age']) { const v = +p[k]; if (v > 0 && v < 400) out[k] = v; }
  if (['female', 'male', 'other'].includes(p.sex)) out.sex = p.sex;
  return out;
}

/** Turn free text into constraints, layered over profile and the previous turn's context. */
export function parseRequest(text, profile = DEFAULT_PROFILE, ctx = {}) {
  const raw = String(text || '').slice(0, 600);
  const t = raw.toLowerCase();
  const c = {
    goal: ctx.goal || profile.goal, level: ctx.level || profile.level, days: ctx.days || profile.days, minutes: ctx.minutes || profile.minutes,
    equipment: ctx.equipment || profile.equipment, injuries: [...new Set([...(ctx.injuries || []), ...(profile.injuries || [])])],
    muscles: [...(ctx.muscles || [])], groups: [...(ctx.groups || [])], split: ctx.split || null, notes: [],
  };
  const heard = [];

  // goal
  if (has(t, /(lose|losing|burn)\s+(body\s*)?fat|fat[- ]?loss|\bcut(ting)?\b|\blean(er)?\b|weight loss|slim|\btone\b|toned/)) { c.goal = 'fat_loss'; heard.push('fat loss'); }
  else if (has(t, /strength|stronger|powerlift|\b1rm\b|\bheavy\b|\bsbd\b/)) { c.goal = 'strength'; heard.push('strength'); }
  else if (has(t, /endurance|stamina|conditioning/)) { c.goal = 'endurance'; heard.push('endurance'); }
  else if (has(t, /build (muscle|size)|hypertrophy|\bbulk|\bgrow\b|\bmuscle\b|bigger|size/)) { c.goal = 'muscle'; heard.push('muscle building'); }
  // level
  if (has(t, /\bbeginner|never (lifted|trained)|brand new|just starting|newbie/)) { c.level = 'beginner'; heard.push('beginner'); }
  else if (has(t, /\badvanced|years of training|experienced/)) { c.level = 'advanced'; }
  else if (has(t, /\bintermediate/)) c.level = 'intermediate';
  // days / minutes
  let m = t.match(/(\d)\s*[- ]?\s*(?:day|days|x\b|times)/);
  if (m && +m[1] >= 1 && +m[1] <= 7) { c.days = +m[1]; heard.push(`${m[1]} days/week`); }
  else { m = t.match(/\b(one|two|three|four|five|six|seven)\s*[- ]?\s*days?/); if (m) { c.days = NUM_WORDS[m[1]]; heard.push(`${c.days} days/week`); } }
  m = t.match(/(\d{2,3})\s*(?:min|minutes|mins)\b/);
  if (m && +m[1] >= 15 && +m[1] <= 180) { c.minutes = +m[1]; heard.push(`${m[1]} min sessions`); }
  else if (has(t, /\b(an|1|one)\s*hour\b/)) { c.minutes = 60; heard.push('60 min sessions'); }
  else if (has(t, /\bquick|short on time|time[- ]crunched/)) { c.minutes = 30; heard.push('short sessions'); }
  // equipment
  if (has(t, /no equipment|bodyweight only|body weight only|without (any )?equipment|calisthenics/)) { c.equipment = ['bodyweight']; heard.push('no equipment'); }
  else if (has(t, /dumbbells? only|only (have )?dumbbells?/)) { c.equipment = ['bodyweight', 'dumbbell', 'bench']; heard.push('dumbbells only'); }
  else if (has(t, /\bhome\b|at home/)) { c.equipment = ['bodyweight', 'dumbbell', 'pullup_bar']; heard.push('home gym'); }
  else if (has(t, /full gym|commercial gym|\bat the gym\b/)) { c.equipment = ALL_EQUIP; heard.push('full gym'); }
  const noBar = has(t, /no barbell|without (a )?barbell|barbell[- ]free/);
  if (noBar) { c.equipment = c.equipment.filter((e) => e !== 'barbell'); heard.push('no barbell'); }
  if (has(t, /no (pull[- ]?up )?bar\b|no pullup/)) c.equipment = c.equipment.filter((e) => e !== 'pullup_bar');
  // injuries (joint mentioned alongside a pain-ish word)
  const PAIN = /friendly|\bsafe\b|safer|gentle|pain|hurt|injur|\bbad\b|\bsore\b|issue|problem|tweak|strain|surgery|avoid|sensitive|cranky|aggravat|bother|ache|achy|sprain|rehab/;
  const NEG = /\b(no|without|never)\s+(\w+\s+)?(pain|issues?|problems?)/;
  const J = { knee: /knee/, shoulder: /shoulder/, lower_back: /lower back|\bback (pain|injury|issue)|bad back|herniat|\bdisc\b|sciatic/, wrist: /wrist/, elbow: /elbow|tennis elbow/, hip: /\bhip\b|\bhips\b/, neck: /\bneck\b/, ankle: /ankle/ };
  const clauses = t.split(/[,.;!?]|\bbut\b|\band\b|\bso\b/);
  for (const [j, re] of Object.entries(J)) {
    const fineRe = new RegExp(`(${re.source})s?\\s+(is |are )?(fine|better|healed|ok|okay|good)\\b`);
    for (const cl of clauses) {
      if (!re.test(cl)) continue;
      if (fineRe.test(cl)) { c.injuries = c.injuries.filter((x) => x !== j); continue; }
      if (PAIN.test(cl) && !NEG.test(cl)) { if (!c.injuries.includes(j)) c.injuries.push(j); heard.push(`${JOINTS[j].toLowerCase()} care`); }
    }
  }
  // split
  if (has(t, /push[\s/-]*pull[\s/-]*legs|\bppl\b/)) c.split = 'ppl';
  else if (has(t, /upper[\s/-]*lower/)) c.split = 'ul';
  else if (has(t, /full[\s-]*body/)) c.split = 'full';
  // targets (muscles / groups)
  const mus = new Set(c.muscles);
  for (const [id, words] of Object.entries(MUSCLE_SYNONYMS)) for (const w of words) if (wordRe(w).test(t)) mus.add(id);
  if (has(t, /\bshoulders?\b|\bdelts?\b/) && ![...mus].some((x) => x.endsWith('delts'))) ['front_delts', 'side_delts', 'rear_delts'].forEach((x) => mus.add(x));
  if (has(t, /\bback\b/) && !has(t, /lower back|back pain|bad back|\bback (injury|issue)/) && !['lats', 'traps', 'lower_back'].some((x) => mus.has(x))) ['lats', 'traps'].forEach((x) => mus.add(x));
  if (has(t, /\barms?\b/) && !['biceps', 'triceps'].some((x) => mus.has(x))) ['biceps', 'triceps'].forEach((x) => mus.add(x));
  if (has(t, /\blegs?\b|lower body/)) ['quads', 'hamstrings', 'glutes', 'calves'].forEach((x) => mus.add(x));
  if (has(t, /upper body/)) c.groups.push('Upper');
  c.muscles = [...mus];
  if (c.muscles.length) heard.push(c.muscles.slice(0, 4).map((x) => MUSCLE_LABEL[x]).join(', '));

  // intent
  const wantsList = has(t, /recommend|suggest|best exercises?|which exercises?|what exercises?|exercises? (for|to)|good for|alternatives?/);
  const wantsProgram = has(t, /program|plan|routine|split|schedule|week|build me|\d\s*[- ]?days?|workout for/);
  c.intent = wantsProgram && !(wantsList && c.muscles.length && !has(t, /program|plan|routine|schedule|week/)) ? 'program' : 'recommend';
  if (!wantsList && !wantsProgram && ctx.intent) c.intent = ctx.intent;
  if (!raw.trim()) c.intent = 'program';
  c.heard = [...new Set(heard)];
  c.muscleLabels = c.muscles.map((x) => MUSCLE_LABEL[x]);
  return c;
}

/* --------------------------------------------------------------- selection helpers */
const usable = (e, c) => e.needs.every((n) => c.equipment.includes(n) || n === 'bodyweight');
const blocked = (e, c) => e.stress.filter((s) => c.injuries.includes(s));
function fit(e, c) {
  const L = LEVEL_N[c.level] || 2;
  let s = 0;
  if (e.lvl > L + 1) s -= 3; else if (e.lvl > L) s -= 1; else if (e.lvl < L && c.goal === 'strength') s -= 0.3;
  if (c.goal === 'strength' && e.cmp) s += 1; if (c.goal === 'strength' && e.needs.includes('barbell')) s += 0.5;
  if (c.goal === 'fat_loss' && e.cmp) s += 1;
  if (c.goal === 'muscle') s += e.cmp ? 0.6 : 0.3;
  if (L === 1 && e.needs.some((n) => n === 'machine' || n === 'cable')) s += 0.4;
  return s;
}
function targetScore(e, muscles) {
  let s = 0;
  for (const m of muscles) { if (e.primary.includes(m)) s += 3; else if (e.secondary.includes(m)) s += 1; }
  return s;
}

export function recommend(c, limit = 6) {
  const muscles = c.muscles.length ? c.muscles : (c.focus || []);
  let pool = EXERCISES.filter((e) => usable(e, c));
  const dropped = [];
  const safe = pool.filter((e) => { const b = blocked(e, c); if (b.length) dropped.push({ e, b }); return !b.length; });
  const out = [];
  const seen = {};
  const scored = (muscles.length ? safe.filter((e) => targetScore(e, muscles) > 0) : safe)
    .map((e) => ({ e, s: (muscles.length ? targetScore(e, muscles) : 1) + fit(e, c) }))
    .sort((a, b) => b.s - a.s);
  for (const x of scored) {
    if (out.length >= limit) break;
    const pen = (seen[x.e.pattern] || 0) * 1.6;
    if (pen > 1.7 && scored.length > limit) continue;
    out.push(x); seen[x.e.pattern] = (seen[x.e.pattern] || 0) + 1;
  }
  let unlock = [];
  if (out.length < 3) {
    unlock = EXERCISES.filter((e) => !usable(e, c) && !blocked(e, c).length && (muscles.length ? targetScore(e, muscles) > 0 : true))
      .map((e) => ({ e, s: (muscles.length ? targetScore(e, muscles) : 1) + fit(e, c) })).sort((a, b) => b.s - a.s).slice(0, 3)
      .map(({ e }) => ({ id: e.id, name: e.name, needs: e.needs.filter((n) => !c.equipment.includes(n)) }));
  }
  const items = out.map(({ e }) => ({
    id: e.id, name: e.name, why: why(e, c, muscles),
    primary: e.primary, secondary: e.secondary, level: e.lvl, equipment: e.needs,
  }));
  const skipped = dropped.filter(({ e }) => muscles.length ? targetScore(e, muscles) > 0 : true).slice(0, 4)
    .map(({ e, b }) => ({ id: e.id, name: e.name, because: b.map((j) => JOINTS[j].toLowerCase()).join(', ') }));
  return { items, skipped, unlock };
}

function why(e, c, muscles) {
  const bits = [];
  const hit = muscles.filter((m) => e.primary.includes(m));
  const side = muscles.filter((m) => !e.primary.includes(m) && e.secondary.includes(m));
  if (hit.length) bits.push(`Primary driver for ${hit.map((m) => MUSCLE_LABEL[m]).join(' & ')}`);
  else if (side.length) bits.push(`Works ${side.map((m) => MUSCLE_LABEL[m]).join(' & ')} as a helper`);
  else bits.push(`Trains ${e.primary.map((m) => MUSCLE_LABEL[m]).join(' & ')}`);
  bits.push(e.cmp ? 'compound lift' : 'isolation lift');
  if (!e.needs.length) bits.push('no equipment');
  else bits.push(e.needs.map((n) => n.replace('_', '-')).join(' + '));
  if (c.injuries.length) bits.push(`avoids ${c.injuries.map((j) => JOINTS[j].toLowerCase()).join('/')} stress`);
  if (c.goal === 'strength' && e.cmp) bits.push('loads heavy well');
  return bits.join(' · ');
}

/* --------------------------------------------------------------- program builder */
const SLOTS = {
  full: [['squat', 'lunge'], ['hpush'], ['hpull', 'vpull'], ['hinge', 'glute'], ['vpush', 'vpull'], ['core']],
  upper: [['hpush'], ['hpull'], ['vpush'], ['vpull'], ['curl'], ['triext'], ['rear']],
  lower: [['squat'], ['hinge'], ['lunge', 'legext'], ['legcurl', 'glute'], ['calf'], ['core']],
  push: [['hpush'], ['vpush'], ['hpush'], ['fraise'], ['triext'], ['core']],
  pull: [['vpull'], ['hpull'], ['rear'], ['curl'], ['shrug'], ['core']],
  legs: [['squat'], ['hinge'], ['glute', 'lunge'], ['legext', 'legcurl'], ['legcurl', 'calf'], ['calf']],
};
const DAY_NAMES = { full: 'Full Body', upper: 'Upper', lower: 'Lower', push: 'Push', pull: 'Pull', legs: 'Legs' };
function splitFor(days, pref) {
  if (pref === 'ppl') return days >= 6 ? ['push', 'pull', 'legs', 'push', 'pull', 'legs'] : days === 5 ? ['push', 'pull', 'legs', 'upper', 'lower'] : ['push', 'pull', 'legs'].slice(0, Math.max(3, days));
  if (pref === 'ul') return days >= 5 ? ['upper', 'lower', 'upper', 'lower', 'upper'].slice(0, days) : ['upper', 'lower', 'upper', 'lower'].slice(0, Math.max(2, days));
  if (pref === 'full') return Array(Math.max(2, Math.min(4, days))).fill('full');
  return ({ 1: ['full'], 2: ['full', 'full'], 3: ['full', 'full', 'full'], 4: ['upper', 'lower', 'upper', 'lower'], 5: ['push', 'pull', 'legs', 'upper', 'lower'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'], 7: ['push', 'pull', 'legs', 'upper', 'lower', 'full'] })[days];
}

function prescription(e, c) {
  const L = LEVEL_N[c.level]; const comp = e.cmp;
  if (e.iso) return { sets: 3, reps: '30–45 s hold', rest: 60, rpe: 'RPE 7' };
  const P = {
    muscle: comp ? { sets: 4, reps: '6–10', rest: 120 } : { sets: 3, reps: '10–15', rest: 75 },
    strength: comp ? { sets: 5, reps: '3–6', rest: 180 } : { sets: 3, reps: '8–12', rest: 90 },
    fat_loss: comp ? { sets: 3, reps: '8–12', rest: 75 } : { sets: 3, reps: '12–15', rest: 45 },
    endurance: { sets: 3, reps: '15–20', rest: 45 },
    general: comp ? { sets: 3, reps: '8–12', rest: 90 } : { sets: 3, reps: '10–15', rest: 60 },
  }[c.goal];
  const rx = { ...P };
  if (L === 1) rx.sets = Math.min(rx.sets, 3);
  if (L === 3 && comp && c.goal !== 'endurance') rx.sets = Math.min(rx.sets + (rx.sets < 5 ? 1 : 0), 5);
  rx.rpe = L === 1 ? 'RPE 6–7' : L === 2 ? 'RPE 7–8' : 'RPE 8–9';
  if (e.pattern === 'calf') { rx.reps = c.goal === 'strength' ? '8–12' : '12–20'; }
  return rx;
}
const estMinutes = (exs) => Math.round(8 + exs.reduce((t, x) => t + x.sets * (40 + x.rest) / 60, 0));

export function buildProgram(c) {
  const days = Math.max(1, Math.min(7, c.days));
  const layout = splitFor(days, c.split);
  const focus = c.muscles.length ? c.muscles : (c.focus || []);
  const used = {};
  const poolAll = EXERCISES.filter((e) => usable(e, c));
  const pool = poolAll.filter((e) => !blocked(e, c).length);
  const swaps = poolAll.filter((e) => blocked(e, c).length);
  const out = [];
  layout.forEach((kind, di) => {
    const inDay = new Set(); const exs = [];
    for (const opts of SLOTS[kind]) {
      const cand = pool.filter((e) => opts.includes(e.pattern) && !inDay.has(e.id))
        .map((e) => ({ e, s: fit(e, c) + targetScore(e, focus) * 0.8 - (used[e.id] || 0) * 1.4 + (opts[0] === e.pattern ? 0.2 : 0) }))
        .sort((a, b) => b.s - a.s);
      if (!cand.length) continue;
      const e = cand[0].e; inDay.add(e.id); used[e.id] = (used[e.id] || 0) + 1;
      exs.push({ id: e.id, ...prescription(e, c) });
    }
    // add accessory volume for focus muscles not yet hit
    for (const m of focus) {
      if (exs.length >= 8) break;
      if (kind === 'lower' && ['biceps', 'triceps', 'chest', 'lats'].includes(m)) continue;
      if (exs.some((x) => EXERCISE_MAP[x.id].primary.includes(m))) continue;
      const side = { upper: ['chest', 'front_delts', 'side_delts', 'rear_delts', 'rotator_cuff', 'traps', 'lats', 'biceps', 'triceps', 'forearms', 'abs', 'obliques'],
        lower: ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'hip_flexors', 'abs', 'obliques', 'lower_back'],
        push: ['chest', 'front_delts', 'side_delts', 'triceps'], pull: ['lats', 'traps', 'rear_delts', 'rotator_cuff', 'biceps', 'forearms', 'lower_back'],
        legs: ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'hip_flexors'], full: Object.keys(MUSCLE_LABEL) }[kind];
      if (!side.includes(m)) continue;
      const cand = pool.filter((e) => !inDay.has(e.id) && e.primary.includes(m))
        .map((e) => ({ e, s: fit(e, c) - (used[e.id] || 0) * 1.2 })).sort((a, b) => b.s - a.s)[0];
      if (cand) { inDay.add(cand.e.id); used[cand.e.id] = (used[cand.e.id] || 0) + 1; exs.push({ id: cand.e.id, ...prescription(cand.e, c) }); }
    }
    // respect the session time budget: drop trailing accessories first
    while (exs.length > 3 && estMinutes(exs) > c.minutes) exs.pop();
    const label = DAY_NAMES[kind];
    const nth = layout.slice(0, di + 1).filter((k) => k === kind).length;
    const total = layout.filter((k) => k === kind).length;
    out.push({ name: `Day ${di + 1} · ${label}${total > 1 ? ` ${'ABCDEFG'[nth - 1] || nth}` : ''}`, kind, exercises: exs, minutes: estMinutes(exs) });
  });

  const notes = [
    'Warm up for 5–8 minutes (easy cardio, then 2 light ramp-up sets of your first lift) before each session.',
    c.goal === 'strength' ? 'Add 2.5 kg / 5 lb to compound lifts whenever you hit the top of the rep range on all sets with 1–2 reps in reserve.'
      : 'Use double progression: stay in the rep range and add load once you hit the top of it on every set.',
    `Aim for ${c.level === 'beginner' ? 'RPE 6–7' : c.level === 'intermediate' ? 'RPE 7–8' : 'RPE 8–9'}: finish most sets with ${c.level === 'beginner' ? '3–4' : c.level === 'intermediate' ? '2–3' : '1–2'} reps in reserve.`,
    'Take a lighter week every 6–8 weeks, or sooner if your performance drops across two sessions.',
  ];
  if (c.injuries.length) notes.push(`Exercises that load your ${c.injuries.map((j) => JOINTS[j].toLowerCase()).join(' / ')} were left out. If something hurts during a movement, stop and see a qualified professional.`);
  const name = `${days}-day ${GOAL_LABEL[c.goal]} plan${focus.length ? ` · ${focus.slice(0, 2).map((m) => MUSCLE_LABEL[m]).join(' & ')} focus` : ''}`;
  return { name, goal: c.goal, level: c.level, days: out, notes, left: swaps.slice(0, 4).map((e) => e.name) };
}

/* --------------------------------------------------------------- reply composition */
export function coach(text, profile, ctx) {
  const c = parseRequest(text, profile, ctx);
  const heard = c.heard.length ? `I picked up: ${c.heard.join(' · ')}.` : '';
  const context = { intent: c.intent, goal: c.goal, level: c.level, days: c.days, minutes: c.minutes, equipment: c.equipment, injuries: c.injuries, muscles: c.muscles, split: c.split };
  const followups = [];
  if (c.intent === 'program') {
    const program = buildProgram(c);
    const total = program.days.reduce((t, d) => t + d.exercises.length, 0);
    const focus = c.muscles.length ? ` with extra work for ${c.muscleLabels.slice(0, 3).join(', ')}` : '';
    const reply = `Here is a ${c.days}-day ${GOAL_LABEL[c.goal]} program${focus}, built for ${c.level === 'beginner' ? 'a beginner' : `an ${c.level === 'advanced' ? 'advanced' : 'intermediate'} lifter`} with ${c.equipment.length >= 6 ? 'full gym access' : c.equipment.length <= 1 ? 'no equipment' : 'your equipment'} and about ${c.minutes} minutes per session (${total} exercises across the week). ${heard}`.trim();
    if (c.days > 3) followups.push('Make it 3 days'); else followups.push('Make it 4 days');
    followups.push(c.equipment.includes('barbell') ? 'No barbell' : 'Full gym version', c.goal === 'strength' ? 'Focus on hypertrophy instead' : 'Focus on strength instead', c.injuries.includes('knee') ? 'Knees are fine now' : 'I have bad knees');
    return { kind: 'program', reply, program, ctx: context, constraints: c, followups };
  }
  const { items, skipped, unlock } = recommend(c, 6);
  const target = c.muscles.length ? c.muscleLabels.slice(0, 4).join(', ') : 'your focus areas';
  let reply = items.length
    ? `Here are my top ${items.length} picks for ${target}, ranked for ${GOAL_LABEL[c.goal]} at the ${c.level} level. ${heard}`.trim()
    : `I couldn't find a match with those constraints. Try loosening the equipment or injury filters. ${heard}`.trim();
  if (unlock.length) reply += ` ${items.length ? 'For more options, ' : 'Adding '}${[...new Set(unlock.flatMap((u) => u.needs))].map((n) => n.replace('_', '-')).join(' / ')} would unlock ${unlock.map((u) => u.name).join(', ')}.`;
  if (skipped.length) reply += ` I held back ${skipped.length} exercise${skipped.length > 1 ? 's' : ''} that would stress your ${c.injuries.map((j) => JOINTS[j].toLowerCase()).join('/')}.`;
  followups.push('Build me a program from these', 'Bodyweight only', c.injuries.includes('shoulder') ? '' : 'Shoulder-friendly options', 'Make it beginner friendly');
  return { kind: 'recommend', reply, items, skipped, unlock, ctx: context, constraints: c, followups: followups.filter(Boolean) };
}
