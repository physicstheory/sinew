// Sinew figure engine
// ---------------------------------------------------------------------------
// 1. A side-view articulated rig (forward kinematics + 2-bone IK) whose
//    segments carry anatomically-placed muscle overlays that light up.
// 2. A front / back anatomical atlas with hoverable, highlightable muscles.
// 3. A keyframe player that tweens poses and reports the current phase.
// ---------------------------------------------------------------------------

const D = Math.PI / 180;
export const GY = 430; // ground line (viewBox y)
export const VB = { w: 760, h: 470 };
const NS = 'http://www.w3.org/2000/svg';

export const L = { torso: 100, neck: 12, head: 19, ua: 62, fa: 56, hand: 11, th: 88, sh: 86 };

/* ------------------------------------------------------------------ muscles */
export const MUSCLES = {
  chest:        { label: 'Pectorals',            group: 'Chest',     info: 'Pulls the arm across the body and pushes it forward.' },
  front_delts:  { label: 'Front delts',          group: 'Shoulders', info: 'Front of the shoulder; raises the arm forward.' },
  side_delts:   { label: 'Side delts',           group: 'Shoulders', info: 'Caps the shoulder; raises the arm out to the side.' },
  rear_delts:   { label: 'Rear delts',           group: 'Shoulders', info: 'Back of the shoulder; draws the arm backward.' },
  rotator_cuff: { label: 'Rotator cuff & teres', group: 'Shoulders', info: 'Small stabilisers that keep the shoulder joint centred.' },
  traps:        { label: 'Trapezius',            group: 'Back',      info: 'Elevates, retracts and rotates the shoulder blade.' },
  lats:         { label: 'Latissimus dorsi',     group: 'Back',      info: 'Pulls the arm down and back; builds back width.' },
  lower_back:   { label: 'Erector spinae',       group: 'Back',      info: 'Holds the spine rigid and extends the torso.' },
  biceps:       { label: 'Biceps',               group: 'Arms',      info: 'Bends the elbow and turns the palm up.' },
  triceps:      { label: 'Triceps',              group: 'Arms',      info: 'Straightens the elbow; three heads, two-thirds of arm size.' },
  forearms:     { label: 'Forearms',             group: 'Arms',      info: 'Grip strength and wrist control.' },
  abs:          { label: 'Rectus abdominis',     group: 'Core',      info: 'Flexes the spine and resists extension.' },
  obliques:     { label: 'Obliques & serratus',  group: 'Core',      info: 'Rotate and brace the trunk; anchor the ribcage.' },
  glutes:       { label: 'Glutes',               group: 'Legs',      info: 'Extend and rotate the hip; your biggest power muscle.' },
  quads:        { label: 'Quadriceps',           group: 'Legs',      info: 'Straighten the knee; four heads on the front of the thigh.' },
  hamstrings:   { label: 'Hamstrings',           group: 'Legs',      info: 'Bend the knee and extend the hip.' },
  adductors:    { label: 'Adductors',            group: 'Legs',      info: 'Draw the thigh inward and stabilise the pelvis.' },
  hip_flexors:  { label: 'Hip flexors',          group: 'Legs',      info: 'Lift the thigh toward the torso.' },
  calves:       { label: 'Calves',               group: 'Legs',      info: 'Point the foot; gastrocnemius and soleus.' },
  tibialis:     { label: 'Tibialis anterior',    group: 'Legs',      info: 'Pulls the toes up; controls the foot.' },
  neck:         { label: 'Neck',                 group: 'Back',      info: 'Holds the head in line with the spine.' },
};
export const MUSCLE_GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Core', 'Legs'];

/* ------------------------------------------------------------------ vectors */
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const dL = (a) => [Math.sin(a * D), Math.cos(a * D)];   // limb dir, 0 = down, + = forward
const dT = (a) => [Math.sin(a * D), -Math.cos(a * D)];  // torso dir, 0 = up, + = forward
const r1 = (n) => Math.round(n * 10) / 10;
const P = (p) => `${r1(p[0])} ${r1(p[1])}`;

function closedSpline(pts) {
  const n = pts.length;
  let d = `M${P(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${P(c1)} ${P(c2)} ${P(p2)}`;
  }
  return d + 'Z';
}

function outline(A, B, prof, ant, capA = 0.55, capB = 0.55) {
  const dir = nrm(sub(B, A));
  const f = [], b = [];
  for (const [t, fw, bw] of prof) {
    const C = add(A, mul(sub(B, A), t));
    f.push(add(C, mul(ant, fw)));
    b.push(sub(C, mul(ant, bw)));
  }
  const first = prof[0], last = prof[prof.length - 1];
  const s = sub(A, mul(dir, (first[1] + first[2]) / 2 * capA));
  const e = add(B, mul(dir, (last[1] + last[2]) / 2 * capB));
  return closedSpline([s, ...f, e, ...b.reverse()]);
}

function lens(A, B, ant, t0, t1, w, off, bias = 0.5, n = 8) {
  const d = sub(B, A);
  const k = Math.log(0.5) / Math.log(Math.min(0.9, Math.max(0.1, bias)));
  const fr = [], bk = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n, t = t0 + (t1 - t0) * s;
    const wd = w * Math.pow(Math.sin(Math.PI * Math.pow(s, k)), 0.5);
    const c = add(add(A, mul(d, t)), mul(ant, off));
    fr.push(add(c, mul(ant, wd)));
    bk.push(sub(c, mul(ant, wd)));
  }
  return closedSpline([...fr, ...bk.reverse().slice(1, -1)]);
}

function ik2(S, Tg, l1, l2, bend) {
  const dx = Tg[0] - S[0], dy = Tg[1] - S[1];
  const d = Math.hypot(dx, dy) || 1e-6;
  const dd = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, d));
  const ux = dx / d, uy = dy / d;
  const a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return {
    mid: [S[0] + ux * a - uy * h * bend, S[1] + uy * a + ux * h * bend],
    end: [S[0] + ux * dd, S[1] + uy * dd],
  };
}

/* ------------------------------------------------------------------ profiles */
const PROF = {
  torso: [[0, 17, 23], [0.15, 17, 19], [0.4, 16, 16], [0.65, 20, 17], [0.88, 15, 15], [1, 9, 10]],
  ua:    [[0, 10, 10], [0.3, 10, 11], [0.6, 9.5, 11], [1, 8, 8]],
  fa:    [[0, 8, 8], [0.25, 9, 8], [0.6, 7, 6], [1, 5, 5]],
  th:    [[0, 16, 20], [0.35, 19, 17], [0.7, 15, 13], [1, 10, 10]],
  sh:    [[0, 10, 11], [0.2, 9, 14], [0.45, 8, 12], [0.8, 6, 7], [1, 5, 5]],
  neck:  [[0, 8, 9], [1, 7, 8]],
};

// Muscle overlays in the side-view rig: seg + position along it + half-thickness + offset toward anterior
const SIDE = {
  chest:        [{ s: 'torso', a: 0.55, b: 0.93, w: 9, o: 9 }],
  abs:          [{ s: 'torso', a: 0.06, b: 0.52, w: 6, o: 9 }],
  obliques:     [{ s: 'torso', a: 0.1, b: 0.5, w: 10, o: 0, bias: 0.5 }],
  lats:         [{ s: 'torso', a: 0.25, b: 0.8, w: 8, o: -7, bias: 0.4 }],
  traps:        [{ s: 'torso', a: 0.7, b: 1.03, w: 8, o: -6 }],
  lower_back:   [{ s: 'torso', a: 0.0, b: 0.45, w: 5, o: -10 }],
  rotator_cuff: [{ s: 'torso', a: 0.6, b: 0.8, w: 4, o: -10 }],
  glutes:       [{ s: 'torso', a: -0.22, b: 0.12, w: 12, o: -11, glute: true }],
  front_delts:  [{ s: 'ua', a: 0.0, b: 0.45, w: 6, o: 5 }],
  side_delts:   [{ s: 'ua', a: -0.04, b: 0.5, w: 8, o: 0 }],
  rear_delts:   [{ s: 'ua', a: 0.0, b: 0.42, w: 5.5, o: -5 }],
  biceps:       [{ s: 'ua', a: 0.2, b: 0.86, w: 6, o: 4.5 }],
  triceps:      [{ s: 'ua', a: 0.1, b: 0.9, w: 6.5, o: -5 }],
  forearms:     [{ s: 'fa', a: 0.05, b: 0.78, w: 6.5, o: 0 }],
  quads:        [{ s: 'th', a: 0.08, b: 0.93, w: 12, o: 6.5 }],
  hamstrings:   [{ s: 'th', a: 0.1, b: 0.93, w: 11, o: -7 }],
  adductors:    [{ s: 'th', a: 0.05, b: 0.6, w: 6, o: 0 }],
  hip_flexors:  [{ s: 'th', a: -0.02, b: 0.3, w: 6, o: 10 }],
  calves:       [{ s: 'sh', a: 0.06, b: 0.66, w: 8, o: -6 }],
  tibialis:     [{ s: 'sh', a: 0.15, b: 0.8, w: 3.5, o: 4 }],
  neck:         [{ s: 'neck', a: 0.0, b: 1.0, w: 5, o: -1 }],
};
const LIMB_MUSCLES = new Set(['front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms',
  'quads', 'hamstrings', 'adductors', 'hip_flexors', 'calves', 'tibialis']);

/* ------------------------------------------------------------------ shared defs */
let defsDone = false;
export function ensureDefs() {
  if (defsDone || typeof document === 'undefined') return;
  defsDone = true;
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('width', '0'); s.setAttribute('height', '0');
  s.setAttribute('aria-hidden', 'true');
  s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  s.innerHTML = `<defs>
    <linearGradient id="g-skin" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a4452"/><stop offset="1" stop-color="#242b35"/></linearGradient>
    <linearGradient id="g-skin-far" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2a313c"/><stop offset="1" stop-color="#1a1f27"/></linearGradient>
    <linearGradient id="g-hot" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff7a45"/><stop offset="1" stop-color="#e5391c"/></linearGradient>
    <linearGradient id="g-warm" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f6c453"/><stop offset="1" stop-color="#d98a2b"/></linearGradient>
    <linearGradient id="g-floor" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".2" stop-color="#fff" stop-opacity=".22"/>
      <stop offset=".8" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="g-steel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9aa3af"/><stop offset="1" stop-color="#5d6672"/></linearGradient>
    <pattern id="p-fiber" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(62)">
      <rect width="5" height="5" fill="rgba(255,150,120,.07)"/><line x1="0" y1="0" x2="0" y2="5" stroke="rgba(255,190,160,.22)" stroke-width=".7"/></pattern>
    <filter id="f-glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="f-glow-s" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>`;
  document.body.prepend(s);
}

const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};

/* ------------------------------------------------------------------ pose maths */
function resolveRel(spec, J, side) {
  const base = {
    world: [0, 0], shoulder: J.shoulder, pelvis: J.pelvis, neck: J.neck, head: J.head,
  }[spec.r || 'world'];
  if (spec.r === 'torso') {
    const tu = nrm(sub(J.neck, J.pelvis));
    const ant = [-tu[1], tu[0]];
    return add(add(J.pelvis, mul(tu, (spec.t ?? 0.5) * L.torso)), mul(ant, spec.a ?? 0));
  }
  return add(base, [spec.x || 0, spec.y || 0]);
}

export function footPts(A, f) {
  const u = dL(f), v = [-u[1], u[0]];
  const F = (a, b) => add(A, add(mul(u, a), mul(v, b)));
  return { heel: F(-10, 11), toe: F(28, 11), pts: [F(-8, -7), F(-11, 6), F(-8, 11.5), F(8, 11.5), F(25, 11.5), F(31, 8), F(27, 2.5), F(12, -2), F(6, -9)] };
}

export function solve(p, ex) {
  const T = p.T ?? 0;
  const tu = dT(T);
  const J = { pelvis: [0, 0] };
  J.neck = mul(tu, L.torso);
  J.shoulder = mul(tu, L.torso - 10 + (p.sh || 0));
  const hu = dT(T + (p.hd || 0));
  J.head = add(J.neck, mul(hu, L.neck + L.head - 2));
  J.tu = tu; J.hu = hu;
  const side = {};
  for (const s of ['n', 'f']) {
    const g = (k) => (s === 'f' && p[k + '2'] !== undefined ? p[k + '2'] : p[k]);
    const th = g('th') ?? 0, kf = g('kf') ?? 0, ua = g('ua') ?? 0, ef = g('ef') ?? 0, ft = g('ft') ?? 90;
    const al = p.al ?? 1;
    const knee = mul(dL(th), L.th);
    const ankle = add(knee, mul(dL(th - kf), L.sh));
    const elbow = add(J.shoulder, mul(dL(ua), L.ua * al));
    const wrist = add(elbow, mul(dL(ua + ef), L.fa * al));
    side[s] = { knee, ankle, ft, elbow, wrist, al, fang: ua + ef };
  }
  // anchor
  const an = ex.anchor || { j: 'pelvis' };
  let off;
  const nn = side.n;
  const fp = footPts(nn.ankle, nn.ft);
  const pel = p.P || [an.x ?? 380, an.y ?? 300];
  if (an.j === 'pelvis') off = pel;
  else {
    const src = { ankle: nn.ankle, toe: fp.toe, heel: fp.heel, shoulder: J.shoulder,
      hand: add(nn.wrist, mul(dL(nn.fang), L.hand)) }[an.j];
    off = sub([an.x, an.y ?? 0], src);
  }
  const tr = (a) => add(a, off);
  for (const k of ['pelvis', 'neck', 'shoulder', 'head']) J[k] = tr(J[k]);
  for (const s of ['n', 'f']) for (const k of ['knee', 'ankle', 'elbow', 'wrist']) side[s][k] = tr(side[s][k]);
  // IK overrides
  for (const s of ['n', 'f']) {
    const S = side[s];
    const hs = (s === 'f' && p.hand2) ? p.hand2 : p.hand;
    if (hs) {
      const tg = resolveRel(hs, J);
      const r = ik2(J.shoulder, tg, L.ua * S.al, L.fa * S.al, hs.b ?? 1);
      S.elbow = r.mid; S.wrist = r.end;
    }
    const fs = (s === 'f' && p.foot2) ? p.foot2 : p.foot;
    if (fs) {
      const tg = resolveRel(fs, J);
      const r = ik2(J.pelvis, tg, L.th, L.sh, fs.b ?? -1);
      S.knee = r.mid; S.ankle = r.end;
    }
  }
  for (const s of ['n', 'f']) {
    const S = side[s];
    const fdir = nrm(sub(S.wrist, S.elbow));
    S.hand = add(S.wrist, mul(fdir, L.hand));
    S.fdir = fdir;
    S.foot = footPts(S.ankle, S.ft);
    J[s] = S;
  }
  return J;
}

/* ------------------------------------------------------------------ equipment */
const COL = { steel: '#a3acb8', steelD: '#6b7480', plate: '#1a1d23', plateRim: '#4a515c', pad: '#2b3039', padEdge: '#4a525e', frame: '#3b424d' };

function circle(c, r, fill, stroke, sw = 1) {
  return `<circle cx="${r1(c[0])}" cy="${r1(c[1])}" r="${r}" fill="${fill}" stroke="${stroke || 'none'}" stroke-width="${sw}"/>`;
}
function poly(pts, fill, stroke, sw = 1) {
  return `<path d="M${pts.map(P).join('L')}Z" fill="${fill}" stroke="${stroke || 'none'}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}
function line(a, b, stroke, sw = 2, extra = '') {
  return `<path d="M${P(a)}L${P(b)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" fill="none" ${extra}/>`;
}
function plate(c, r = 28) {
  return circle(c, r, COL.plate, COL.plateRim, 1.6) + circle(c, r - 8, 'none', '#2d323a', 1.2) +
    circle(c, 5.5, 'url(#g-steel)', '#2a2f37', 1) + circle(c, 2, '#2a2f37');
}

function drawEquip(list, J, ex) {
  let back = '', front = '';
  const tu = nrm(sub(J.neck, J.pelvis));
  const ant = [-tu[1], tu[0]];
  for (const q of list || []) {
    switch (q.k) {
      case 'floor-mat': {
        back += `<rect x="${q.x0 ?? 120}" y="${GY - 4}" width="${(q.x1 ?? 660) - (q.x0 ?? 120)}" height="6" rx="3" fill="${COL.pad}" stroke="${COL.padEdge}"/>`;
        break;
      }
      case 'barbell': {
        let c;
        if (q.at === 'back') c = add(J.neck, mul(ant, -9));
        else if (q.at === 'pelvis') c = add(J.pelvis, [q.x || 0, q.y || 0]);
        else c = J.n.hand;
        front += plate(c, q.r || 28);
        break;
      }
      case 'dumbbell': {
        const hexp = (c) => {
          const pts = []; for (let i = 0; i < 6; i++) pts.push([c[0] + Math.cos(i * Math.PI / 3 + 0.5) * 12, c[1] + Math.sin(i * Math.PI / 3 + 0.5) * 12]);
          return poly(pts, COL.plate, COL.plateRim, 1.4) + circle(c, 3.2, COL.steel);
        };
        back += hexp(J.f.hand);
        front += hexp(J.n.hand);
        break;
      }
      case 'bar-handle': {
        front += line(add(J.n.hand, [-1, -9]), add(J.n.hand, [-1, 9]), COL.steel, 3.5);
        break;
      }
      case 'pullbar': {
        const x = q.x, y = q.y;
        back += line([x + 70, y], [x + 70, GY], COL.frame, 8) + line([x - 14, y], [x + 70, y], COL.frame, 6);
        front += circle([x, y], 5.5, 'url(#g-steel)', '#2a2f37', 1.2);
        break;
      }
      case 'cable': {
        const h = J.n.hand;
        const f = [q.from[0], q.from[1] === 'hand' ? h[1] : q.from[1]];
        back += line(f, q.tower === 'ground' ? [f[0], GY] : [f[0], 0], COL.frame, 9);
        back += circle(f, 11, '#20242b', COL.steelD, 2) + circle(f, 3, COL.steel);
        back += line(f, h, '#c9d0da', 1.8, 'stroke-opacity=".85"');
        break;
      }
      case 'bench': {
        const side = q.front ? 1 : -1;
        const sd = mul(ant, side);
        const gap = q.gap ?? 22, th = 12;
        const ext = q.ext ?? 0;
        const s0 = add(add(J.pelvis, mul(sd, gap)), mul(tu, -ext - 14));
        const e0 = add(add(J.neck, mul(sd, gap)), mul(tu, q.over ?? 10));
        if (!q.noBack) back += poly([s0, e0, add(e0, mul(sd, th)), add(s0, mul(sd, th))], COL.pad, COL.padEdge, 1.4);
        if (q.seat) {
          const sy = J.pelvis[1] + 24;
          back += `<rect x="${r1(J.pelvis[0] - 16)}" y="${r1(sy)}" width="70" height="12" rx="5" fill="${COL.pad}" stroke="${COL.padEdge}" stroke-width="1.4"/>`;
          back += line([J.pelvis[0] + 6, sy + 12], [J.pelvis[0] + 6, GY], COL.frame, 7);
          back += line([J.pelvis[0] + 44, sy + 12], [J.pelvis[0] + 44, GY], COL.frame, 7);
        } else {
          const mid = mul(add(s0, e0), 0.5);
          const gy = Math.max(s0[1], e0[1]) + th + 2;
          back += line([s0[0] + 6, gy], [s0[0] + 6, GY], COL.frame, 7);
          back += line([e0[0] - 6, gy], [e0[0] - 6, GY], COL.frame, 7);
        }
        break;
      }
      case 'hip-bench': {
        const sx = J.shoulder[0], sy = J.shoulder[1] + 15;
        back += `<rect x="${r1(sx - 62)}" y="${r1(sy)}" width="96" height="12" rx="5" fill="${COL.pad}" stroke="${COL.padEdge}" stroke-width="1.4"/>`;
        back += line([sx - 46, sy + 12], [sx - 46, GY], COL.frame, 7) + line([sx + 20, sy + 12], [sx + 20, GY], COL.frame, 7);
        break;
      }
      case 'thigh-pad': {
        const a = J.n.knee, b = J.pelvis, c = add(b, mul(sub(a, b), 0.55));
        const n = nrm(sub(a, b)), pn = [-n[1], n[0]];
        front += poly([add(add(c, mul(n, -9)), mul(pn, -17)), add(add(c, mul(n, 9)), mul(pn, -17)),
          add(add(c, mul(n, 9)), mul(pn, -29)), add(add(c, mul(n, -9)), mul(pn, -29))], COL.pad, COL.padEdge, 1.4);
        break;
      }
      case 'shin-pad': {
        const a = J.n.knee, b = J.n.ankle, c = add(a, mul(sub(b, a), q.t ?? 0.86));
        front += circle(c, 8, COL.pad, COL.padEdge, 1.6);
        break;
      }
      case 'foot-plate': {
        const x = q.x ?? J.n.foot.toe[0] + 8;
        back += `<rect x="${r1(x)}" y="${GY - 84}" width="12" height="84" rx="4" fill="${COL.pad}" stroke="${COL.padEdge}" stroke-width="1.4"/>`;
        break;
      }
      case 'ground-weight': {
        break;
      }
      default: break;
    }
  }
  return { back, front };
}


/* ------------------------------------------------------------------ auto-framing */
const boxCache = new Map();
export function fitBox(ex, headroom = 0, ratio = 1.4) {
  const key = ex.id + '|' + headroom;
  if (boxCache.has(key)) return boxCache.get(key);
  const base = ex.base || {};
  const poses = ex.keys.map((k) => ({ ...base, ...k.p }));
  const samples = [...poses];
  for (let i = 0; i < poses.length - 1; i++) samples.push(lerpVal(poses[i], poses[i + 1], 0.5));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const add = (p, r = 0) => { x0 = Math.min(x0, p[0] - r); x1 = Math.max(x1, p[0] + r); y0 = Math.min(y0, p[1] - r); y1 = Math.max(y1, p[1] + r); };
  for (const p of samples) {
    const J = solve(p, ex);
    add(J.pelvis, 20); add(J.neck, 14); add(J.head, 24); add(J.shoulder, 12);
    for (const s of ['n', 'f']) { const S = J[s]; add(S.knee, 12); add(S.ankle, 12); S.foot.pts.forEach((q) => add(q)); add(S.elbow, 10); add(S.wrist, 8); add(S.hand, 8); }
    for (const q of ex.equip || []) {
      if (q.k === 'barbell') add(q.at === 'back' ? J.neck : J.n.hand, (q.r || 28) + 6);
      else if (q.k === 'dumbbell') add(J.n.hand, 18);
      else if (q.k === 'cable') add([q.from[0], q.from[1] === 'hand' ? J.n.hand[1] : q.from[1]], 14);
      else if (q.k === 'pullbar') { add([q.x, q.y], 8); add([q.x + 70, q.y], 6); }
      else if (q.k === 'foot-plate') add([q.x ?? 450, GY - 84], 10);
      else if (q.k === 'hip-bench') add([J.shoulder[0] - 62, J.shoulder[1] + 15], 6);
    }
  }
  add([(x0 + x1) / 2, GY + 10]);
  const pad = 30;
  x0 -= pad; x1 += pad; y0 -= pad - headroom; y1 += 8;
  let w = x1 - x0, hgt = y1 - y0;
  if (w / hgt < ratio) { const nw = hgt * ratio; x0 -= (nw - w) / 2; w = nw; }
  else { const nh = w / ratio; y0 -= nh - hgt; hgt = nh; }
  const v = `${r1(x0)} ${r1(y0)} ${r1(w)} ${r1(hgt)}`;
  boxCache.set(key, v);
  return v;
}

/* ------------------------------------------------------------------ Rig */
export function createRig(host, ex, opts = {}) {
  ensureDefs();
  const svg = el('svg', { viewBox: opts.crop || fitBox(ex, opts.headroom || 0), class: 'rig', role: 'img', 'aria-label': `${ex.name} movement animation` });
  const prim = new Set(ex.primary || []), sec = new Set(ex.secondary || []);

  const floor = el('g', { class: 'rig-floor' }, svg);
  el('rect', { x: -300, y: GY, width: 1400, height: 3, fill: 'url(#g-floor)' }, floor);
  for (let x = -280; x < 1100; x += 40) el('path', { d: `M${x} ${GY + 6}h18`, stroke: 'rgba(255,255,255,.07)', 'stroke-width': 2 }, floor);

  const eqBack = el('g', { class: 'rig-eq' }, svg);
  const mk = (cls, parent) => el('g', { class: cls }, parent);
  const gFar = mk('rig-far', svg), gBody = mk('rig-body', svg), gNear = mk('rig-near', svg);
  const eqFront = el('g', { class: 'rig-eq' }, svg);

  const skin = (parent, far) => el('path', { class: 'sk', fill: far ? 'url(#g-skin-far)' : 'url(#g-skin)' }, parent);
  const state = (m) => (prim.has(m) ? 'p' : sec.has(m) ? 's' : '');

  const parts = { far: {}, near: {}, body: {} };
  const muscles = [];

  function buildLimbs(side, parent, far) {
    const o = parts[side];
    o.th = skin(parent, far); o.sh = skin(parent, far); o.foot = skin(parent, far);
    o.ua = skin(parent, far); o.fa = skin(parent, far); o.hand = skin(parent, far);
    o.knee = el('circle', { class: 'sk', r: 10.5, fill: far ? 'url(#g-skin-far)' : 'url(#g-skin)' }, parent);
    o.elbow = el('circle', { class: 'sk', r: 8, fill: far ? 'url(#g-skin-far)' : 'url(#g-skin)' }, parent);
    o.hip = el('circle', { class: 'sk', r: 15, fill: far ? 'url(#g-skin-far)' : 'url(#g-skin)' }, parent);
    o.sho = el('circle', { class: 'sk', r: 11, fill: far ? 'url(#g-skin-far)' : 'url(#g-skin)' }, parent);
    for (const m in SIDE) {
      if (!LIMB_MUSCLES.has(m) && !(m === 'glutes' && !far)) continue;
      for (const sp of SIDE[m]) {
        const e = el('path', { class: `m ${state(m)}`, 'data-m': m }, parent);
        muscles.push({ e, sp, side, m });
      }
    }
  }
  buildLimbs('far', gFar, true);
  // body
  parts.body.torso = skin(gBody, false);
  parts.body.neck = skin(gBody, false);
  parts.body.head = skin(gBody, false);
  for (const m in SIDE) {
    if (LIMB_MUSCLES.has(m) || m === 'glutes') continue;
    for (const sp of SIDE[m]) {
      const e = el('path', { class: `m ${state(m)}`, 'data-m': m }, gBody);
      muscles.push({ e, sp, side: 'body', m });
    }
  }
  parts.body.face = el('path', { class: 'face' }, gBody);
  buildLimbs('near', gNear, false);

  host.appendChild(svg);

  const sideMap = { far: 'f', near: 'n' };
  function setPose(p, eff = 0.6) {
    const J = solve(p, ex);
    svg.style.setProperty('--eff', String(eff));
    const tu = J.tu;
    const torsoAnt = [-tu[1], tu[0]];
    const segs = { torso: { A: J.pelvis, B: J.neck, ant: torsoAnt }, neck: { A: J.neck, B: J.head, ant: [-J.hu[1], J.hu[0]] } };
    parts.body.torso.setAttribute('d', outline(J.pelvis, J.neck, PROF.torso, torsoAnt, 0.7, 0.4));
    const nb = nrm(sub(J.head, J.neck));
    parts.body.neck.setAttribute('d', outline(J.neck, add(J.head, mul(nb, -6)), PROF.neck, [-nb[1], nb[0]], 0.4, 0.3));
    // head
    const hc = J.head, hant = [-J.hu[1], J.hu[0]];
    const hp = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      let r = 19;
      const fwd = Math.cos(a), up = Math.sin(a);
      if (fwd > 0.6 && Math.abs(up) < 0.45) r += 3.2 * Math.max(0, 1 - Math.abs(up - 0.05) * 3.2);
      if (up < -0.55) r -= 1.2; // chin
      hp.push(add(hc, add(mul(hant, fwd * r * 0.98), mul(J.hu, up * r * 1.05))));
    }
    parts.body.head.setAttribute('d', closedSpline(hp));
    // hair cap
    const hairPts = [];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (0.05 + i * 0.1125) + Math.PI * 0.0;
      const r = 20.2;
      hairPts.push(add(hc, add(mul(hant, -Math.cos(a) * r * 0.99 + 3), mul(J.hu, Math.sin(a) * r * 1.03))));
    }
    parts.body.face.setAttribute('d', 'M' + hairPts.map(P).join('L'));

    for (const sd of ['far', 'near']) {
      const S = J[sideMap[sd]];
      const o = parts[sd];
      const thAnt = (A, B) => { const d = nrm(sub(B, A)); return [d[1], -d[0]]; };
      const aTh = thAnt(J.pelvis, S.knee), aSh = thAnt(S.knee, S.ankle);
      const aUa = thAnt(J.shoulder, S.elbow), aFa = thAnt(S.elbow, S.wrist);
      o.th.setAttribute('d', outline(J.pelvis, S.knee, PROF.th, aTh, 0.9, 0.5));
      o.sh.setAttribute('d', outline(S.knee, S.ankle, PROF.sh, aSh, 0.5, 0.5));
      o.ua.setAttribute('d', outline(J.shoulder, S.elbow, PROF.ua, aUa, 0.9, 0.5));
      o.fa.setAttribute('d', outline(S.elbow, S.wrist, PROF.fa, aFa, 0.5, 0.7));
      o.foot.setAttribute('d', closedSpline(S.foot.pts));
      const hcen = add(S.wrist, mul(S.fdir, 6.5));
      const hn = [S.fdir[1], -S.fdir[0]];
      o.hand.setAttribute('d', closedSpline([add(hcen, mul(S.fdir, 7)), add(hcen, mul(hn, 5)), add(hcen, mul(S.fdir, -5.5)), sub(hcen, mul(hn, 5))]));
      for (const [k, pt] of [['knee', S.knee], ['elbow', S.elbow], ['hip', J.pelvis], ['sho', J.shoulder]]) {
        o[k].setAttribute('cx', r1(pt[0])); o[k].setAttribute('cy', r1(pt[1]));
      }
      segs[sd] = { th: { A: J.pelvis, B: S.knee, ant: aTh }, sh: { A: S.knee, B: S.ankle, ant: aSh },
        ua: { A: J.shoulder, B: S.elbow, ant: aUa }, fa: { A: S.elbow, B: S.wrist, ant: aFa } };
    }
    for (const mm of muscles) {
      const sg = mm.side === 'body' ? segs[mm.sp.s] : (mm.sp.s === 'torso' ? segs.torso : segs[mm.side][mm.sp.s]);
      if (!sg) continue;
      mm.e.setAttribute('d', lens(sg.A, sg.B, sg.ant, mm.sp.a, mm.sp.b, mm.sp.w, mm.sp.o, mm.sp.bias ?? 0.5));
    }
    const eq = drawEquip(ex.equip, J, ex);
    eqBack.innerHTML = eq.back; eqFront.innerHTML = eq.front;
    return J;
  }
  return { svg, setPose, destroy() { svg.remove(); } };
}

/* ------------------------------------------------------------------ Player */
const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

function lerpVal(a, b, u) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * u;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const o = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = lerpVal(a[k] ?? b[k], b[k] ?? a[k], u);
    return o;
  }
  return u < 0.5 ? a : b;
}

export class Player {
  constructor(rig, ex) {
    this.rig = rig; this.ex = ex; this.speed = 1; this.playing = true; this.time = 0;
    const base = ex.base || {};
    this.keys = ex.keys.map((k) => ({ ...k, pose: { ...base, ...k.p } }));
    const n = this.keys.length;
    // ping-pong: 0..n-1 then n-2..1
    this.seq = ex.seq || [...Array(n).keys(), ...Array.from({ length: Math.max(0, n - 2) }, (_, i) => n - 2 - i)];
    this.tl = [];
    let t = 0;
    for (let i = 0; i < this.seq.length; i++) {
      const a = this.seq[i], b = this.seq[(i + 1) % this.seq.length];
      const kb = this.keys[a];
      const hold = kb.hold ?? 0.45;
      this.tl.push({ type: 'hold', key: a, t0: t, t1: t + hold }); t += hold;
      const mv = this.keys[Math.max(a, b)].t ?? 1.4;
      this.tl.push({ type: 'move', a, b, t0: t, t1: t + mv }); t += mv;
    }
    this.total = t;
    this.onphase = null;
    this.render();
  }
  at(time) {
    const tt = ((time % this.total) + this.total) % this.total;
    const seg = this.tl.find((s) => tt >= s.t0 && tt < s.t1) || this.tl[0];
    if (seg.type === 'hold') {
      const k = this.keys[seg.key];
      return { pose: k.pose, eff: k.eff ?? 0.5, key: seg.key, target: seg.key, phase: 'hold', u: (tt - seg.t0) / (seg.t1 - seg.t0), tt };
    }
    const u = ease((tt - seg.t0) / (seg.t1 - seg.t0));
    const A = this.keys[seg.a], B = this.keys[seg.b];
    return { pose: lerpVal(A.pose, B.pose, u), eff: lerpVal(A.eff ?? 0.5, B.eff ?? 0.5, u), key: u < 0.5 ? seg.a : seg.b, target: seg.b, from: seg.a, phase: 'move', u, tt };
  }
  render() {
    const s = this.at(this.time);
    this.rig.setPose(s.pose, s.eff);
    this.state = s;
    if (this.onframe) this.onframe(s, this.time / this.total);
    return s;
  }
  tick(dt) { if (this.playing) { this.time += dt * this.speed; this.render(); } }
  seek(frac) { this.time = frac * this.total; this.render(); }
  seekKey(i) {
    const seg = this.tl.find((q) => q.type === 'hold' && q.key === i);
    this.time = seg.t0 + 0.01; this.render();
  }
}

/* ------------------------------------------------------------------ Anatomy atlas */
const AN = {
  cx: 130,
  shoulder: [62, 104], elbow: [76, 192], wrist: [88, 268],
  hip: [24, 266], knee: [27, 374], ankle: [26, 494],
};
const AP = {
  arm: { ua: [[0, 12.5, 12.5], [0.3, 13, 13], [0.7, 11, 11], [1, 8.5, 8.5]], fa: [[0, 9, 9], [0.2, 9.8, 9.8], [0.7, 6.8, 6.8], [1, 5, 5]] },
  leg: { th: [[0, 19, 19], [0.25, 20, 20], [0.7, 15, 15], [1, 11.5, 11.5]], sh: [[0, 11, 11], [0.2, 12, 12], [0.6, 8.8, 8.8], [1, 5.8, 5.8]] },
};
const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;

function anatomyHalf(view) {
  const front = view === 'front';
  const sil = [], mus = [];
  const A = AN;
  const vAnt = [1, 0];
  const seg = (a, b) => ({ A: a, B: b, ant: vAnt });
  const sh = seg(A.hip, A.knee), cf = seg(A.knee, A.ankle), ua = seg(A.shoulder, A.elbow), fa = seg(A.elbow, A.wrist);
  // silhouette
  sil.push(outline(A.hip, A.knee, AP.leg.th, vAnt, 0.9, 0.5));
  sil.push(outline(A.knee, A.ankle, AP.leg.sh, vAnt, 0.5, 0.5));
  sil.push(outline(A.shoulder, A.elbow, AP.arm.ua, vAnt, 0.9, 0.5));
  sil.push(outline(A.elbow, A.wrist, AP.arm.fa, vAnt, 0.5, 0.5));
  sil.push(closedSpline([[86, 268], [93, 276], [96, 292], [92, 304], [86, 300], [82, 284]]));
  sil.push(closedSpline([[14, 492], [34, 490], [40, 504], [38, 514], [16, 514], [10, 506]]));
  // trunk (half, mirrored for closed shape later)
  const trunk = [[10, 76], [32, 88], [54, 96], [56, 112], [48, 134], [44, 160], [38, 190], [35, 214], [39, 240], [45, 262], [40, 278], [14, 290], [0, 292]];
  const tr = [...trunk, ...trunk.slice(1, -1).reverse().map(([x, y]) => [-x, y]), ...[]];
  const trunkFull = [...trunk.slice(0, -1), [0, 292], ...trunk.slice(0, -1).reverse().slice(0).map(([x, y]) => [-x, y]).slice(0)];
  const M = (m, d) => mus.push({ m, d });
  const LS = (s, a, b, w, o, bias) => lens(s.A, s.B, s.ant, a, b, w, o, bias);

  if (front) {
    M('traps', 'M10 80C24 84 42 90 54 99C48 103 38 99 26 95C18 92 12 89 8 86Z');
    M('neck', 'M5 62L11 66C13 72 15 78 17 85L11 86C8 79 6 70 5 62Z');
    M('chest', 'M3 102C18 96 36 97 52 108C54 124 48 140 38 148C26 153 12 151 3 147Z');
    M('front_delts', 'M50 99C58 93 68 96 72 106C74 118 70 128 63 133C56 124 52 112 50 99Z');
    M('side_delts', 'M67 97C75 97 81 105 80 117C79 127 74 133 69 135C71 123 71 108 67 97Z');
    [152, 169, 186, 203].forEach((y, i) => M('abs', rr(3.6, y, [15, 15, 14, 12][i], 14, 3.5)));
    M('obliques', 'M21 152C31 149 40 153 42 161C44 183 42 205 37 224C30 228 24 226 21 220C23 200 22 173 21 152Z');
    M('obliques', 'M41 128C46 126 50 128 52 132C50 137 45 139 41 138Z');
    M('obliques', 'M40 142C45 140 49 142 50 146C48 150 44 152 40 151Z');
    M('hip_flexors', 'M10 228C22 232 32 246 36 262C30 267 24 267 20 262C16 250 10 240 10 228Z');
    M('biceps', LS(ua, 0.22, 0.84, 7.6, -1, 0.45));
    M('forearms', LS(fa, 0.05, 0.8, 7, 0, 0.35));
    M('adductors', LS(sh, 0.06, 0.62, 6, -11, 0.4));
    M('quads', LS(sh, 0.1, 0.84, 8.2, 0, 0.45));
    M('quads', LS(sh, 0.16, 0.9, 6.4, 10.5, 0.5));
    M('quads', LS(sh, 0.5, 0.95, 6.4, -8, 0.7));
    M('tibialis', LS(cf, 0.08, 0.8, 4.4, 1.5, 0.4));
    M('calves', LS(cf, 0.05, 0.42, 4.2, 8.5, 0.5));
  } else {
    M('lats', 'M10 158C22 136 38 126 50 128C52 148 48 178 38 205C30 213 20 209 14 199C10 185 8 172 10 158Z');
    M('traps', 'M3 80L12 82C28 88 44 94 54 100C52 112 46 124 34 138C24 150 12 164 3 180Z');
    M('rotator_cuff', 'M32 114C42 109 51 113 53 123C49 132 39 134 31 130C29 124 29 118 32 114Z');
    M('rear_delts', 'M50 100C60 94 71 98 73 109C74 120 69 128 62 131C55 122 51 112 50 100Z');
    M('side_delts', 'M67 98C75 98 81 106 80 118C79 127 74 133 69 135C71 123 71 108 67 98Z');
    M('lower_back', 'M3 184C10 182 16 188 18 200C20 216 20 232 17 246L3 248Z');
    M('glutes', 'M3 246C16 240 36 244 44 256C50 270 44 286 30 294C18 298 6 292 3 280Z');
    M('triceps', LS(ua, 0.1, 0.86, 6.8, -2.6, 0.45));
    M('triceps', LS(ua, 0.12, 0.68, 5.4, 5.2, 0.4));
    M('forearms', LS(fa, 0.05, 0.8, 7, 0, 0.35));
    M('adductors', LS(sh, 0.08, 0.5, 3.4, -13, 0.4));
    M('hamstrings', LS(sh, 0.1, 0.92, 7.2, 6.8, 0.45));
    M('hamstrings', LS(sh, 0.1, 0.92, 6.4, -6.2, 0.45));
    M('calves', LS(cf, 0.04, 0.54, 6.6, -5, 0.35));
    M('calves', LS(cf, 0.04, 0.5, 6, 6, 0.35));
    M('calves', LS(cf, 0.42, 0.82, 5, 0, 0.4));
  }
  return { sil, mus, trunk };
}

export function createAnatomy(host, view = 'front', opts = {}) {
  ensureDefs();
  const svg = el('svg', { viewBox: '0 0 260 530', class: `atlas atlas-${view}`, role: 'img', 'aria-label': `${view} muscle map` });
  const { sil, mus, trunk } = anatomyHalf(view);
  const cx = 130;
  const sg = el('g', { class: 'atlas-sil' }, svg);
  const mk = (flip) => `translate(${cx} 0)${flip ? ' scale(-1 1)' : ''}`;
  const halves = [false, true];
  const shapes = [];
  const trunkD = closedSpline([...trunk.slice(0, -1), [0, 292], ...trunk.slice(0, -1).reverse().map(([x, y]) => [-x, y])]);
  for (const flip of halves) sil.forEach((d) => shapes.push(`<path d="${d}" transform="${mk(flip)}"/>`));
  shapes.push(`<path d="${trunkD}" transform="translate(${cx} 0)"/>`);
  shapes.push(`<ellipse cx="${cx}" cy="40" rx="19" ry="24"/>`);
  shapes.push(`<rect x="${cx - 9}" y="58" width="18" height="30" rx="6"/>`);
  const silSvg = shapes.join('');
  sg.innerHTML = `<g class="rim">${silSvg}</g><g class="fill" fill="url(#g-skin)">${silSvg}</g>`;
  const mg = el('g', { class: 'atlas-m' }, svg);
  mg.innerHTML = halves.map((flip) => `<g transform="${mk(flip)}">${mus.map((q) => `<path class="m" data-m="${q.m}" d="${q.d}"/>`).join('')}</g>`).join('');
  if (view === 'front') {
    el('path', { d: `M${cx - 8} 40 q8 4 16 0`, class: 'atlas-face', fill: 'none' }, svg);
  }
  el('text', { x: 130, y: 524, 'text-anchor': 'middle', class: 'atlas-cap' }, svg).textContent = view === 'front' ? 'ANTERIOR' : 'POSTERIOR';
  host.appendChild(svg);

  const api = {
    svg,
    set(primary = [], secondary = []) {
      const p = new Set(primary), s = new Set(secondary);
      svg.querySelectorAll('.m').forEach((m) => {
        const id = m.dataset.m;
        m.classList.toggle('p', p.has(id));
        m.classList.toggle('s', !p.has(id) && s.has(id));
      });
    },
    hover(cb) {
      svg.addEventListener('pointermove', (e) => { const m = e.target.closest?.('.m'); cb(m ? m.dataset.m : null, e); });
      svg.addEventListener('pointerleave', (e) => cb(null, e));
    },
    click(cb) {
      svg.addEventListener('click', (e) => { const m = e.target.closest?.('.m'); if (m) cb(m.dataset.m, e); });
    },
    focus(id) {
      svg.querySelectorAll('.m').forEach((m) => m.classList.toggle('f', !!id && m.dataset.m === id));
    },
  };
  return api;
}
