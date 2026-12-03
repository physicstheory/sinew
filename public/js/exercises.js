// Sinew exercise library.
// Shared by the browser (animation + UI) and the server (coach / program planner).
//
// Pose vocabulary (all angles in degrees, figure faces right):
//   T  torso lean from vertical (+ forward)        hd head tilt offset
//   th thigh angle from straight-down (+ forward)  kf knee flexion
//   ua upper-arm angle from straight-down          ef elbow flexion (forearm = ua + ef)
//   ft foot angle (90 = flat)                      al arm length scale (foreshortening)
//   th2 kf2 ua2 ef2 ft2 … = far-side limb overrides
//   hand / foot  = IK targets {r:'world|shoulder|pelvis|head|torso', x, y, b}
// ---------------------------------------------------------------------------

const GY = 430;
const STAND = { j: 'ankle', x: 350, y: GY - 11.5 };

export const EQUIPMENT = {
  bodyweight: 'Bodyweight',
  dumbbell: 'Dumbbells',
  barbell: 'Barbell + plates',
  bench: 'Bench',
  cable: 'Cable machine',
  machine: 'Machines',
  pullup_bar: 'Pull-up bar',
};

export const JOINTS = {
  knee: 'Knees', shoulder: 'Shoulders', lower_back: 'Lower back', wrist: 'Wrists',
  elbow: 'Elbows', hip: 'Hips', neck: 'Neck', ankle: 'Ankles',
};

export const PATTERNS = {
  squat: 'Squat', hinge: 'Hinge', lunge: 'Lunge', glute: 'Glute bridge', legext: 'Knee extension', legcurl: 'Knee flexion',
  calf: 'Calf', hpush: 'Horizontal press', vpush: 'Vertical press', fraise: 'Shoulder raise', triext: 'Triceps',
  vpull: 'Vertical pull', hpull: 'Horizontal pull', curl: 'Biceps curl', rear: 'Rear delt / upper back',
  core: 'Core', shrug: 'Shrug',
};

const mk = (o) => o;

export const EXERCISES = [
  /* ============================================================ LEGS */
  mk({
    id: 'back-squat', name: 'Barbell Back Squat', cat: 'Legs', pattern: 'squat', lvl: 2, cmp: true,
    needs: ['barbell'], stress: ['knee', 'lower_back', 'hip'],
    primary: ['quads', 'glutes'], secondary: ['adductors', 'hamstrings', 'lower_back', 'abs', 'calves'],
    summary: 'The king of lower-body lifts: a loaded, full-range squat that builds quads, glutes and trunk strength together.',
    anchor: STAND,
    base: { T: 6, th: 0, kf: 0, ft: 90, hand: { r: 'torso', t: 1.0, a: -9, b: -1 } },
    equip: [{ k: 'barbell', at: 'back', r: 27 }],
    keys: [
      { n: 'Brace & unrack', p: {}, eff: 0.25, cue: 'Bar on your upper traps, elbows down, big breath into your belly and brace.' },
      { n: 'Sit down & back', p: { T: 26, th: 55, kf: 72 }, eff: 0.6, t: 1.3, cue: 'Hips and knees bend together. Knees track over your toes.' },
      { n: 'Bottom', p: { T: 42, th: 98, kf: 128 }, eff: 1, t: 1.2, hold: 0.7, cue: 'Thighs at or just below parallel. Bar stays over mid-foot.' },
    ],
    steps: [
      'Set the bar on your upper traps (high-bar) or rear delts (low-bar). Grip just outside the shoulders and pull your shoulder blades together to build a shelf.',
      'Unrack, take two small steps back and set your feet shoulder-width, toes turned out 15–30°.',
      'Take a big breath into your belly and brace as if about to be punched. Keep that brace for the whole rep.',
      'Break at the hips and knees together and sit down between your heels. Keep your whole foot glued to the floor.',
      'Descend until your hip crease passes below the top of your knee, then drive the floor away to stand, hips and chest rising together.',
    ],
    cues: ['Screw your feet into the floor', 'Knees out over the little toe', 'Chest proud, bar over mid-foot', 'Push the floor away'],
    mistakes: [
      ['Knees caving in', 'Push your knees out in line with your toes; a light band round the knees teaches the feel.'],
      ['Heels lifting', 'Elevate heels on small plates or work on ankle mobility; keep weight over mid-foot.'],
      ['Hips shooting up first', 'Your chest and hips should rise at the same speed. Lighten the load and slow the ascent.'],
      ['Cutting depth', 'Squat to a box or a target depth until parallel is automatic.'],
    ],
    breathe: 'Inhale and brace at the top. Hold through the descent and drive, exhale as you pass the sticking point or at lockout.',
    tempo: '3-1-1-0', rest: 150, alt: ['goblet-squat', 'leg-extension'],
    tips: 'Film a set from the side. Bar path should be a vertical line over mid-foot.',
  }),

  mk({
    id: 'goblet-squat', name: 'Goblet Squat', cat: 'Legs', pattern: 'squat', lvl: 1, cmp: true,
    needs: ['dumbbell'], stress: ['knee'],
    primary: ['quads', 'glutes'], secondary: ['abs', 'adductors', 'hamstrings', 'forearms'],
    summary: 'A front-loaded squat that teaches depth, an upright torso and bracing. The best squat for beginners.',
    anchor: STAND,
    base: { T: 4, th: 0, kf: 0, ft: 90, hand: { r: 'torso', t: 0.8, a: 20, b: 1 } },
    equip: [{ k: 'dumbbell' }],
    keys: [
      { n: 'Stand tall', p: {}, eff: 0.25, cue: 'Hold the dumbbell vertically against your chest, elbows pointing down.' },
      { n: 'Descend', p: { T: 18, th: 58, kf: 78 }, eff: 0.6, t: 1.3, cue: 'Sit between your heels. Keep the weight tight to your chest.' },
      { n: 'Deep bottom', p: { T: 30, th: 100, kf: 136 }, eff: 1, t: 1.2, hold: 0.7, cue: 'Elbows brush inside your knees. Chest stays tall.' },
    ],
    steps: [
      'Hold one dumbbell vertically by the top head against your sternum, elbows tucked.',
      'Stand with feet just wider than shoulders, toes slightly out.',
      'Brace your abs and squat down, pushing your knees out so your elbows can drop between them.',
      'Pause for a beat at the bottom without relaxing, then drive up through your whole foot.',
    ],
    cues: ['Elbows inside the knees', 'Tall chest', 'Ribs down, belly braced'],
    mistakes: [
      ['Weight drifting forward', 'Pull the dumbbell into your chest; keep your heels heavy.'],
      ['Rounding the lower back at depth', 'Stop where your pelvis starts to tuck under; mobility will improve with practice.'],
    ],
    breathe: 'Inhale on the way down, exhale as you stand.', tempo: '2-1-1-0', rest: 90, alt: ['back-squat', 'reverse-lunge'],
    tips: 'Use it as a warm-up for heavier squats too: 2 slow sets of 8 with a 3 second pause at the bottom.',
  }),

  mk({
    id: 'reverse-lunge', name: 'Dumbbell Reverse Lunge', cat: 'Legs', pattern: 'lunge', lvl: 1, cmp: true,
    needs: ['dumbbell'], stress: ['knee', 'hip'],
    primary: ['quads', 'glutes'], secondary: ['hamstrings', 'adductors', 'calves', 'obliques'],
    summary: 'A knee-friendlier lunge: step backward, keep the front shin vertical, and load glutes and quads one leg at a time.',
    anchor: { j: 'ankle', x: 390, y: GY - 11.5 },
    base: { T: 4, th: 0, kf: 0, th2: 0, kf2: 0, ft: 90, ft2: 90, ua: 0, ef: 6 },
    equip: [{ k: 'dumbbell' }],
    keys: [
      { n: 'Stand tall', p: {}, eff: 0.2, cue: 'Feet hip-width, dumbbells by your sides, ribs stacked over pelvis.' },
      { n: 'Step back', p: { T: 8, th: 45, kf: 50, th2: -12, kf2: 25, ft2: 75 }, eff: 0.55, t: 1.2, cue: 'Reach one foot back and land on the ball of the foot.' },
      { n: 'Back knee low', p: { T: 10, th: 84, kf: 96, th2: -28, kf2: 82, ft2: 20 }, eff: 1, t: 1.1, hold: 0.6, cue: 'Front shin vertical, back knee a hand-width off the floor.' },
    ],
    steps: [
      'Stand tall with a dumbbell in each hand, arms by your sides.',
      'Step one foot back about a stride and a half, landing softly on the ball of the foot.',
      'Lower straight down until the back knee hovers a hand-width above the floor and the front shin is near vertical.',
      'Push through the front heel and mid-foot to stand and bring the back foot in. Alternate legs.',
    ],
    cues: ['Straight down, not forward', 'Front heel heavy', 'Hips square'],
    mistakes: [
      ['Front knee shoots way past toes', 'Take a longer step back so the front shin stays near vertical.'],
      ['Wobbling side to side', 'Widen your stance slightly as if on train tracks.'],
    ],
    breathe: 'Inhale as you step back, exhale as you stand.', tempo: '2-0-1-0', rest: 90, alt: ['goblet-squat', 'hip-thrust'],
    tips: 'Reverse lunges load the knee less than forward lunges, a good default if knees complain.',
  }),

  mk({
    id: 'romanian-deadlift', name: 'Romanian Deadlift', cat: 'Legs', pattern: 'hinge', lvl: 2, cmp: true,
    needs: ['barbell'], stress: ['lower_back'],
    primary: ['hamstrings', 'glutes'], secondary: ['lower_back', 'forearms', 'traps', 'lats'],
    summary: 'The hip-hinge specialist. Hamstrings and glutes stretch under load while the spine stays flat.',
    anchor: STAND,
    base: { T: 2, th: 0, kf: 6, ft: 90, ua: -6, ef: 0 },
    equip: [{ k: 'barbell', at: 'hand', r: 26 }],
    keys: [
      { n: 'Lockout', p: {}, eff: 0.3, cue: 'Stand tall holding the bar at thigh level, soft knees.' },
      { n: 'Push hips back', p: { T: 35, th: 14, kf: 14 }, eff: 0.7, t: 1.5, cue: 'Hips travel back like closing a car door with your butt.' },
      { n: 'Stretch', p: { T: 68, th: 28, kf: 22 }, eff: 1, t: 1.4, hold: 0.6, cue: 'Bar scrapes your legs, back flat. Stop when hamstrings are fully stretched.' },
    ],
    steps: [
      'Hold the bar at hip height with an overhand grip, feet hip-width, knees soft.',
      'Pull your shoulder blades back and down and keep your chin tucked so your neck stays neutral.',
      'Push your hips straight back, letting the bar slide down your thighs while your shins stay near vertical.',
      'Lower until you feel a deep hamstring stretch (about mid-shin for most), spine flat.',
      'Squeeze your glutes and drive your hips forward to stand tall.',
    ],
    cues: ['Hips back, not down', 'Bar drags down the legs', 'Flat back, proud chest'],
    mistakes: [
      ['Rounding the lower back', 'Reduce range: only hinge as far as you can keep a flat spine.'],
      ['Turning it into a squat', 'Knees stay almost straight; the movement is the hips going back.'],
      ['Bar drifting away', 'Keep your lats tight and think about sliding the bar down your thighs.'],
    ],
    breathe: 'Inhale and brace at the top, hold on the way down, exhale as you drive up.', tempo: '3-1-1-0', rest: 120,
    alt: ['hip-thrust', 'leg-curl'], tips: 'Doing them with a light grip (hooks or straps) lets your hamstrings, not your hands, limit the set.',
  }),

  mk({
    id: 'deadlift', name: 'Conventional Deadlift', cat: 'Legs', pattern: 'hinge', lvl: 3, cmp: true,
    needs: ['barbell'], stress: ['lower_back', 'hip'],
    primary: ['glutes', 'hamstrings', 'lower_back'], secondary: ['quads', 'traps', 'lats', 'forearms', 'abs'],
    summary: 'Pick a loaded bar up off the floor. The most complete test of whole-body strength there is.',
    anchor: STAND,
    base: { ft: 90, ua: -4, ef: 0 },
    equip: [{ k: 'barbell', at: 'hand', r: 27 }],
    keys: [
      { n: 'Setup', p: { T: 58, th: 75, kf: 95 }, eff: 0.7, cue: 'Bar over mid-foot, shins near it, hips higher than knees, lats tight.' },
      { n: 'Leave the floor', p: { T: 38, th: 50, kf: 55 }, eff: 1, t: 1.5, cue: 'Push the floor away. Keep the bar against your legs.' },
      { n: 'Lockout', p: { T: 2, th: 0, kf: 0 }, eff: 0.85, t: 1.3, hold: 0.7, cue: 'Stand tall, glutes squeezed. Don\'t lean back.' },
    ],
    steps: [
      'Stand with the bar over mid-foot, about hip-width stance. Hinge down and grip just outside your legs.',
      'Drop your hips until your shins touch the bar, then pull your chest up and your shoulders slightly in front of the bar.',
      '"Pull the slack out" of the bar by engaging your lats until you hear the plates click.',
      'Push the floor away with your legs, keeping the bar against your shins and thighs.',
      'Once the bar passes the knees, drive your hips through and stand tall. Reverse the motion under control.',
    ],
    cues: ['Bend the bar around your shins', 'Push the floor away', 'Squeeze the glutes at the top'],
    mistakes: [
      ['Jerking the bar off the floor', 'Take tension first, then push. Nothing should be sudden.'],
      ['Hips shooting up first', 'Think "chest and hips rise together"; lower the weight if needed.'],
      ['Overextending at lockout', 'Finish with a glute squeeze, not by leaning back.'],
    ],
    breathe: 'Big breath and brace before each rep; exhale at the top and reset.', tempo: '1-0-1-2', rest: 180, alt: ['romanian-deadlift', 'hip-thrust'],
    tips: 'Treat every rep as a fresh single: reset your breath, tension and position.',
  }),

  mk({
    id: 'hip-thrust', name: 'Barbell Hip Thrust', cat: 'Legs', pattern: 'glute', lvl: 1, cmp: true,
    needs: ['barbell', 'bench'], stress: [],
    primary: ['glutes'], secondary: ['hamstrings', 'quads', 'adductors', 'abs'],
    summary: 'The best isolator for glute strength and size. Your hips drive the bar upward from a bench.',
    anchor: { j: 'shoulder', x: 250, y: GY - 112 },
    base: { ft: 90, hd: 25, foot: { r: 'world', x: 432, y: GY - 11.5, b: -1 }, hand: { r: 'pelvis', x: 2, y: -20, b: 1 } },
    equip: [{ k: 'hip-bench' }, { k: 'barbell', at: 'hand', r: 24 }],
    keys: [
      { n: 'Hips low', p: { T: -42 }, eff: 0.3, cue: 'Upper back on the bench, bar in your hip crease, shins near vertical at the top.' },
      { n: 'Drive up', p: { T: -66 }, eff: 0.8, t: 1.1, cue: 'Push through your whole foot and lift the hips.' },
      { n: 'Squeeze', p: { T: -87 }, eff: 1, t: 1.0, hold: 0.8, cue: 'Hips fully extended, ribs down, chin tucked, glutes squeezed.' },
    ],
    steps: [
      'Sit with your upper back against a bench, bar rolled over your hips on a pad.',
      'Plant your feet hip-width, shins vertical when your hips are at the top.',
      'Tuck your chin and ribs down, drive through your heels and mid-foot and lift your hips until your torso is parallel to the floor.',
      'Squeeze your glutes hard for a second, then lower under control until the plates nearly touch the floor.',
    ],
    cues: ['Chin tucked, ribs down', 'Shins vertical at the top', 'Squeeze, don\'t arch'],
    mistakes: [
      ['Over-arching the lower back', 'Tuck your ribs down; finish with a posterior pelvic tilt.'],
      ['Feet too close to the bench', 'Move your feet out until your shins are vertical at the top.'],
    ],
    breathe: 'Inhale at the bottom, exhale as you thrust and squeeze.', tempo: '2-1-1-1', rest: 90, alt: ['reverse-lunge', 'romanian-deadlift'],
    tips: 'A towel or squat pad under the bar saves your hip bones.',
  }),

  mk({
    id: 'calf-raise', name: 'Standing Calf Raise', cat: 'Legs', pattern: 'calf', lvl: 1, cmp: false,
    needs: ['dumbbell'], stress: ['ankle'],
    primary: ['calves'], secondary: ['tibialis'],
    summary: 'Straight-leg calf raises that hit the gastrocnemius through a full stretch-to-squeeze range.',
    anchor: { j: 'toe', x: 380, y: GY },
    base: { T: 2, th: 0, kf: 0, ua: 0, ef: 4 },
    equip: [{ k: 'dumbbell' }],
    keys: [
      { n: 'Deep stretch', p: { ft: 94 }, eff: 0.4, cue: 'Heels down, feel the calf stretch for a second.' },
      { n: 'Rise', p: { ft: 70 }, eff: 0.8, t: 0.9 },
      { n: 'Peak squeeze', p: { ft: 52 }, eff: 1, t: 0.8, hold: 0.9, cue: 'Rise as high as possible onto the balls of your feet and pause.' },
    ],
    steps: [
      'Stand with the balls of your feet on a step or plate (or flat on the floor), dumbbells at your sides.',
      'Lower your heels to a full stretch and pause.',
      'Press through the big toe and rise as high as you can, pausing for a second at the top.',
      'Lower slowly and repeat without bouncing.',
    ],
    cues: ['Big toe pressure', 'Pause at the top and bottom', 'Straight knees'],
    mistakes: [
      ['Bouncing out of the bottom', 'Pause for a full second in the stretch; the calf is built for slow, long-range work.'],
      ['Short range of motion', 'Use a step so your heels can drop below your toes.'],
    ],
    breathe: 'Exhale up, inhale down.', tempo: '2-1-1-1', rest: 60, alt: ['leg-curl'],
    tips: 'Calves respond to high reps (12–20) and slow tempos.',
  }),

  mk({
    id: 'leg-extension', name: 'Machine Leg Extension', cat: 'Legs', pattern: 'legext', lvl: 1, cmp: false,
    needs: ['machine'], stress: ['knee'],
    primary: ['quads'], secondary: ['hip_flexors'],
    summary: 'Straighten your knee against a pad. A pure quad isolator, especially the rectus femoris.',
    anchor: { j: 'pelvis', x: 320, y: GY - 98 },
    base: { T: -8, th: 90, ft: 90, ua: 8, ef: 30, hand: { r: 'pelvis', x: 22, y: 22, b: 1 } },
    equip: [{ k: 'bench', seat: true, over: 8, gap: 22 }, { k: 'shin-pad', t: 0.88 }],
    keys: [
      { n: 'Knees bent', p: { kf: 92, ft: 82 }, eff: 0.3, cue: 'Pad on your lower shin, knees aligned with the machine pivot.' },
      { n: 'Extend', p: { kf: 40, ft: 95 }, eff: 0.8, t: 1.0 },
      { n: 'Squeeze', p: { kf: 2, ft: 108 }, eff: 1, t: 0.9, hold: 0.8, cue: 'Fully straighten the knee and squeeze the quads for a beat.' },
    ],
    steps: [
      'Adjust the seat so your knees line up with the machine\'s pivot and the pad sits on your lower shins.',
      'Grip the handles and sit tall, back against the pad.',
      'Extend your legs until the knees are straight and squeeze the quads hard.',
      'Lower slowly, stopping just before the weight stack rests.',
    ],
    cues: ['Squeeze the quad at the top', 'Control the lowering', 'Hips glued to the seat'],
    mistakes: [
      ['Swinging the weight', 'Choose a load you can lift in 1 second and lower in 3.'],
      ['Hips lifting off the seat', 'Hold the handles and keep your hips pressed down.'],
    ],
    breathe: 'Exhale as you extend, inhale as you lower.', tempo: '1-1-3-0', rest: 60, alt: ['goblet-squat', 'reverse-lunge'],
    tips: 'Knees complain? Cap the range at about 70–90° of flexion and keep the weight moderate.',
  }),

  mk({
    id: 'leg-curl', name: 'Lying Leg Curl', cat: 'Legs', pattern: 'legcurl', lvl: 1, cmp: false,
    needs: ['machine'], stress: [],
    primary: ['hamstrings'], secondary: ['calves'],
    summary: 'Curl the pad toward your glutes. A direct hamstring isolator that complements hip-hinge work.',
    anchor: { j: 'pelvis', x: 480, y: GY - 96 },
    base: { T: 90, hd: -25, th: -90, ua: 36, ef: 60, hand: { r: 'shoulder', x: 16, y: 28, b: 1 } },
    equip: [{ k: 'bench', front: true, gap: 20, ext: 60, over: 14 }, { k: 'shin-pad', t: 0.9 }],
    keys: [
      { n: 'Legs long', p: { kf: 2, ft: 0 }, eff: 0.3, cue: 'Lie face down, pad just above your heels, hips pressed into the bench.' },
      { n: 'Curl', p: { kf: 60, ft: -50 }, eff: 0.8, t: 1.0 },
      { n: 'Peak contraction', p: { kf: 112, ft: -112 }, eff: 1, t: 0.9, hold: 0.8, cue: 'Curl as far as you can, hips still glued down.' },
    ],
    steps: [
      'Lie face down with the pad just above your heels and your knees just over the end of the bench.',
      'Grip the handles and keep your hips pressed down.',
      'Curl your heels toward your glutes, squeezing the hamstrings at the top.',
      'Lower for 3 seconds until your legs are almost straight.',
    ],
    cues: ['Hips pinned', 'Heels to glutes', 'Control the lowering'],
    mistakes: [
      ['Hips popping up', 'Reduce the weight and pin your hips down with your hands.'],
      ['Using momentum', 'Slow down. The lowering phase is where hamstrings grow.'],
    ],
    breathe: 'Exhale curling, inhale lowering.', tempo: '1-1-3-0', rest: 60, alt: ['romanian-deadlift', 'hip-thrust'],
    tips: 'Point your toes (plantar-flex) at the top to bias the hamstrings even more.',
  }),

  /* ============================================================ PUSH */
  mk({
    id: 'bench-press', name: 'Barbell Bench Press', cat: 'Chest', pattern: 'hpush', lvl: 2, cmp: true,
    needs: ['barbell', 'bench'], stress: ['shoulder', 'elbow', 'wrist'],
    primary: ['chest'], secondary: ['triceps', 'front_delts'],
    summary: 'The classic horizontal press: chest, triceps and front delts drive the bar from sternum to lockout.',
    anchor: { j: 'pelvis', x: 470, y: GY - 114 },
    base: { T: -90, th: 0, ft: 90, foot: { r: 'world', x: 552, y: GY - 11.5, b: -1 } },
    equip: [{ k: 'bench', ext: 42, over: 14 }, { k: 'barbell', at: 'hand', r: 28 }],
    keys: [
      { n: 'Lockout', p: { ua: 180, ef: 0 }, eff: 0.6, cue: 'Bar over your shoulders, shoulder blades pinched, feet planted.' },
      { n: 'Lower', p: { ua: 110, ef: 70 }, eff: 0.5, t: 1.5, cue: 'Elbows at about 45–60° from your torso, forearms vertical.' },
      { n: 'Touch', p: { ua: 40, ef: 140 }, eff: 1, t: 1.3, hold: 0.5, cue: 'Bar lightly touches mid-chest, then drive back up and slightly toward your face.' },
    ],
    steps: [
      'Lie with your eyes under the bar. Pinch your shoulder blades together and down, feet planted with a slight arch.',
      'Grip slightly wider than shoulders, wrists stacked over elbows. Unrack and hold the bar over your shoulders.',
      'Take a breath and lower the bar under control to your mid-chest, elbows about 45–60° from your sides.',
      'Press the bar back up in a slight arc toward the rack, driving through your whole body, until your arms lock out.',
    ],
    cues: ['Break the bar in half', 'Shoulder blades pinned back and down', 'Leg drive, feet grounded'],
    mistakes: [
      ['Flared elbows (90°)', 'Tuck to roughly 45–60°; it protects the shoulders and strengthens the press.'],
      ['Bouncing the bar off the chest', 'Touch and press; pause a half-second on lighter sets.'],
      ['Butt lifting off the bench', 'Drive through the feet but keep your glutes planted.'],
    ],
    breathe: 'Inhale as you lower, hold briefly at the chest, exhale through the press.', tempo: '2-1-1-0', rest: 150,
    alt: ['incline-db-press', 'push-up'], tips: 'Use a spotter or safety arms when going heavy.',
  }),

  mk({
    id: 'incline-db-press', name: 'Incline Dumbbell Press', cat: 'Chest', pattern: 'hpush', lvl: 1, cmp: true,
    needs: ['dumbbell', 'bench'], stress: ['shoulder'],
    primary: ['chest', 'front_delts'], secondary: ['triceps'],
    summary: 'An upward-angled press that emphasises the upper chest. Dumbbells allow a natural path and deeper stretch.',
    anchor: { j: 'pelvis', x: 410, y: GY - 106 },
    base: { T: -48, hd: 6, ft: 90, th: 0, foot: { r: 'world', x: 492, y: GY - 11.5, b: -1 } },
    equip: [{ k: 'bench', seat: true, over: 12, gap: 22 }, { k: 'dumbbell' }],
    keys: [
      { n: 'Top', p: { ua: 172, ef: 0 }, eff: 0.6, cue: 'Dumbbells over your upper chest, wrists stacked over elbows.' },
      { n: 'Lower', p: { ua: 105, ef: 67 }, eff: 0.5, t: 1.4 },
      { n: 'Deep stretch', p: { ua: 40, ef: 132 }, eff: 1, t: 1.2, hold: 0.5, cue: 'Lower until you feel a chest stretch, elbows about 45° from your torso.' },
    ],
    steps: [
      'Set a bench at 30–45°. Sit with the dumbbells on your thighs and kick them up as you lie back.',
      'Pinch your shoulder blades together and plant your feet.',
      'Lower the dumbbells until your elbows are slightly below your torso and you feel a deep stretch in your chest.',
      'Press back up so your hands meet above the upper chest.',
    ],
    cues: ['Pinch shoulder blades', 'Elbows at 45°', 'Press up and slightly in'],
    mistakes: [
      ['Bench too steep', '30° hits the upper chest; steeper angles shift work to the shoulders.'],
      ['Elbows flared', 'Tuck them to roughly 45° from your torso.'],
    ],
    breathe: 'Inhale lowering, exhale pressing.', tempo: '2-1-1-0', rest: 90, alt: ['bench-press', 'push-up'],
    tips: 'Set the angle at 30° if your shoulders feel pinchy at 45°.',
  }),

  mk({
    id: 'push-up', name: 'Push-Up', cat: 'Chest', pattern: 'hpush', lvl: 1, cmp: true,
    needs: [], stress: ['wrist', 'shoulder'],
    primary: ['chest'], secondary: ['triceps', 'front_delts', 'abs'],
    summary: 'A full-body plank that moves. Builds chest, triceps and core with zero equipment.',
    anchor: { j: 'toe', x: 150, y: GY },
    base: { kf: 0, ft: 25, hd: 0, hand: { r: 'world', x: 396, y: GY - 14, b: 1 } },
    equip: [],
    keys: [
      { n: 'Top plank', p: { T: 68, th: -68 }, eff: 0.5, cue: 'Hands under shoulders, body in one straight line, glutes and abs braced.' },
      { n: 'Lower', p: { T: 77, th: -77 }, eff: 0.6, t: 1.3, cue: 'Elbows about 45° from your torso. The whole body lowers as one piece.' },
      { n: 'Chest to floor', p: { T: 86, th: -86 }, eff: 1, t: 1.2, hold: 0.4, cue: 'Chest hovers a fist from the floor, then press away.' },
    ],
    steps: [
      'Place your hands just wider than your shoulders, fingers spread, body in a straight line from head to heels.',
      'Brace your abs and squeeze your glutes so your hips do not sag.',
      'Lower your whole body as one unit until your chest is a fist from the floor.',
      'Press the floor away until your arms are straight.',
    ],
    cues: ['Plank first, then press', 'Elbows 45°', 'Push the floor away'],
    mistakes: [
      ['Sagging hips', 'Tuck your pelvis and squeeze your glutes. Elevate your hands if needed.'],
      ['Head dropping first', 'Keep your neck neutral, eyes on a spot slightly ahead of your hands.'],
      ['Elbows flared out wide', 'Aim them 45° back; it saves your shoulders.'],
    ],
    breathe: 'Inhale lowering, exhale pressing.', tempo: '2-0-1-0', rest: 75, alt: ['incline-db-press', 'bench-press'],
    tips: 'Too hard? Put your hands on a bench. Too easy? Slow the lowering to 4 seconds.',
  }),

  mk({
    id: 'overhead-press', name: 'Standing Barbell Overhead Press', cat: 'Shoulders', pattern: 'vpush', lvl: 2, cmp: true,
    needs: ['barbell'], stress: ['shoulder', 'lower_back'],
    primary: ['front_delts', 'side_delts'], secondary: ['triceps', 'traps', 'chest', 'abs'],
    summary: 'Press a bar from collarbone to overhead lockout. Builds shoulders and teaches whole-body tension.',
    anchor: { j: 'ankle', x: 340, y: GY - 11.5 },
    base: { T: 0, th: 0, kf: 0, ft: 90 },
    equip: [{ k: 'barbell', at: 'hand', r: 26 }],
    keys: [
      { n: 'Rack position', p: { hand: { r: 'shoulder', x: 17, y: -3, b: 1 } }, eff: 0.4, cue: 'Bar on the front delts, forearms vertical, glutes squeezed, ribs down.' },
      { n: 'Press', p: { T: -2, hand: { r: 'shoulder', x: 10, y: -68, b: 1 } }, eff: 0.85, t: 1.2, cue: 'Move your head back slightly so the bar travels in a straight line.' },
      { n: 'Lockout', p: { T: -4, hand: { r: 'shoulder', x: 2, y: -116, b: 1 } }, eff: 1, t: 1.0, hold: 0.7, cue: 'Biceps by ears, bar over mid-foot, shoulders shrugged up.' },
    ],
    steps: [
      'Hold the bar at your collarbone, grip just outside the shoulders, elbows slightly in front.',
      'Squeeze your glutes, brace your abs, and tuck your ribs down.',
      'Press the bar straight up, moving your head back out of its path, then push it through the "window" once it clears your forehead.',
      'Lock out overhead with the bar over mid-foot. Lower back to your collarbone with control.',
    ],
    cues: ['Squeeze the glutes', 'Head through the window', 'Biceps by the ears'],
    mistakes: [
      ['Leaning back excessively', 'Keep your ribs tucked and glutes tight; think "tall spine".'],
      ['Pressing in front of the body', 'The bar should finish over mid-foot, not out in front.'],
    ],
    breathe: 'Take a big breath at the bottom, exhale at lockout.', tempo: '1-0-2-0', rest: 150, alt: ['front-raise', 'incline-db-press'],
    tips: 'Wrist wraps and a thumbs-around grip protect your wrists on heavier sets.',
  }),

  mk({
    id: 'front-raise', name: 'Dumbbell Front Raise', cat: 'Shoulders', pattern: 'fraise', lvl: 1, cmp: false,
    needs: ['dumbbell'], stress: ['shoulder'],
    primary: ['front_delts'], secondary: ['side_delts', 'chest', 'traps'],
    summary: 'Lift the weight in front of you to eye level. A direct isolation move for the front of the shoulder.',
    anchor: STAND,
    base: { T: -2, th: 0, kf: 0, ft: 90, ef: 5 },
    equip: [{ k: 'dumbbell' }],
    keys: [
      { n: 'Arms down', p: { ua: 4 }, eff: 0.25, cue: 'Dumbbells at your thighs, slight bend in the elbows.' },
      { n: 'Raise', p: { ua: 48 }, eff: 0.8, t: 1.1 },
      { n: 'Eye level', p: { ua: 88 }, eff: 1, t: 1.0, hold: 0.6, cue: 'Stop at about eye level. Don\'t swing, don\'t shrug.' },
    ],
    steps: [
      'Stand tall holding the dumbbells in front of your thighs with a slight elbow bend.',
      'Raise your arms in front of you to eye level, leading with the elbows and keeping your torso still.',
      'Pause for a beat, then lower under control.',
    ],
    cues: ['Lead with the elbows', 'Don\'t rock', 'Pause at the top'],
    mistakes: [
      ['Using momentum', 'Lighten the weight and keep your glutes tight.'],
      ['Lifting above eye level', 'Past 90° the traps take over from the delts.'],
    ],
    breathe: 'Exhale up, inhale down.', tempo: '1-1-3-0', rest: 60, alt: ['overhead-press', 'face-pull'],
    tips: 'Keep your reps high (10–15) and your loads light; front delts already get lots of work from presses.',
  }),

  mk({
    id: 'triceps-pushdown', name: 'Cable Triceps Pushdown', cat: 'Arms', pattern: 'triext', lvl: 1, cmp: false,
    needs: ['cable'], stress: ['elbow'],
    primary: ['triceps'], secondary: ['forearms'],
    summary: 'Pin your elbows and extend them against a cable. A clean, constant-tension triceps builder.',
    anchor: { j: 'ankle', x: 320, y: GY - 11.5 },
    base: { T: 10, th: 0, kf: 0, ft: 90, ua: 4 },
    equip: [{ k: 'cable', from: [440, 56] }, { k: 'bar-handle' }],
    keys: [
      { n: 'Elbows bent', p: { ef: 108 }, eff: 0.4, cue: 'Elbows glued to your ribs, forearms about parallel to the floor.' },
      { n: 'Push down', p: { ef: 55 }, eff: 0.8, t: 0.9 },
      { n: 'Full lockout', p: { ef: 2 }, eff: 1, t: 0.8, hold: 0.7, cue: 'Straighten completely and squeeze the triceps.' },
    ],
    steps: [
      'Attach a bar or rope to a high pulley. Stand slightly leaning forward, elbows pinned to your sides.',
      'Press the handle down until your elbows are fully straight and squeeze your triceps.',
      'Let the handle rise under control until your forearms are about parallel to the floor, elbows still pinned.',
    ],
    cues: ['Elbows locked at your sides', 'Squeeze at the bottom', 'Slow on the way up'],
    mistakes: [
      ['Elbows drifting forward', 'Pin your elbows to your ribs; only your forearms move.'],
      ['Leaning over the weight', 'Reduce the load; the movement should be an arm extension, not a body press.'],
    ],
    breathe: 'Exhale pressing, inhale returning.', tempo: '1-1-3-0', rest: 60, alt: ['push-up', 'bench-press'],
    tips: 'A rope lets your hands separate at the bottom for an extra squeeze.',
  }),

  /* ============================================================ PULL */
  mk({
    id: 'pull-up', name: 'Pull-Up', cat: 'Back', pattern: 'vpull', lvl: 2, cmp: true,
    needs: ['pullup_bar'], stress: ['shoulder', 'elbow'],
    primary: ['lats'], secondary: ['biceps', 'rear_delts', 'traps', 'forearms', 'rotator_cuff'],
    summary: 'Pull your chin over the bar. The classic test of upper-body pulling strength and lat width.',
    anchor: { j: 'hand', x: 384, y: 50 },
    base: { T: -3, th: 6, kf: 42, th2: 0, kf2: 48, ft: 60, ft2: 55, hd: 0 },
    equip: [{ k: 'pullbar', x: 384, y: 50 }],
    keys: [
      { n: 'Dead hang', p: { ua: -180, ef: 0, al: 1 }, eff: 0.3, cue: 'Hands just wider than shoulders, shoulder blades gently set.' },
      { n: 'Pull', p: { ua: -97, ef: -83, al: 0.85, T: -6 }, eff: 0.85, t: 1.5, cue: 'Drive your elbows down toward your back pockets.' },
      { n: 'Chin over bar', p: { ua: -14, ef: -166, al: 0.78, T: -10 }, eff: 1, t: 1.3, hold: 0.7, cue: 'Chest to the bar. Stay tight, no kipping.' },
    ],
    steps: [
      'Grab the bar with an overhand grip a little wider than your shoulders. Hang with straight arms.',
      'Start the pull by pulling your shoulder blades down and back, then drive your elbows toward your hips.',
      'Pull until your chin clears the bar and your chest approaches it.',
      'Lower under control until your arms are fully straight, then repeat.',
    ],
    cues: ['Elbows to back pockets', 'Chest to the bar', 'Full dead-hang every rep'],
    mistakes: [
      ['Half reps', 'Start every rep from straight arms and finish with the chin over the bar.'],
      ['Kipping or swinging', 'Squeeze your glutes and legs together; tight and controlled.'],
      ['Shrugging up into the ears', 'Pull the shoulder blades down first.'],
    ],
    breathe: 'Exhale as you pull up, inhale as you lower.', tempo: '1-1-3-0', rest: 120, alt: ['lat-pulldown', 'seated-row'],
    tips: 'Can\'t do one yet? Do slow 5-second lowerings from the top, or use a band.',
  }),

  mk({
    id: 'barbell-row', name: 'Bent-Over Barbell Row', cat: 'Back', pattern: 'hpull', lvl: 2, cmp: true,
    needs: ['barbell'], stress: ['lower_back'],
    primary: ['lats', 'traps'], secondary: ['rear_delts', 'biceps', 'lower_back', 'forearms', 'rotator_cuff'],
    summary: 'A heavy hinge-and-pull that builds the thickness of the whole back.',
    anchor: STAND,
    base: { T: 62, th: 36, kf: 34, ft: 90, hd: -14 },
    equip: [{ k: 'barbell', at: 'hand', r: 26 }],
    keys: [
      { n: 'Hang', p: { ua: 0, ef: 2 }, eff: 0.35, cue: 'Hinge until your torso is about 30° above horizontal, back flat, bar below the knees.' },
      { n: 'Pull', p: { ua: -45, ef: 45 }, eff: 0.8, t: 1.0 },
      { n: 'Squeeze', p: { ua: -88, ef: 88 }, eff: 1, t: 0.9, hold: 0.7, cue: 'Bar touches your lower ribs. Pinch your shoulder blades together.' },
    ],
    steps: [
      'Stand with the bar over mid-foot. Hinge your hips back until your torso is about 30–45° above horizontal. Grip just outside your legs.',
      'Brace your abs and keep your back flat. Let the bar hang with arms straight.',
      'Pull the bar toward your lower ribs, driving your elbows back and squeezing your shoulder blades together.',
      'Lower with control until your arms are straight. Your torso angle stays the same all set.',
    ],
    cues: ['Elbows to the ceiling', 'Pull to your belly button', 'Torso doesn\'t move'],
    mistakes: [
      ['Standing up as you pull', 'Lock your torso angle; reduce the weight if you can\'t.'],
      ['Rounding the back', 'Only hinge as low as you can keep a flat spine.'],
      ['Pulling to the chest', 'Aim for your lower ribs to keep lats in control.'],
    ],
    breathe: 'Inhale at the bottom, exhale as you row.', tempo: '1-1-2-0', rest: 120, alt: ['seated-row', 'lat-pulldown'],
    tips: 'A chest-supported or cable row is gentler on the lower back.',
  }),

  mk({
    id: 'lat-pulldown', name: 'Lat Pulldown', cat: 'Back', pattern: 'vpull', lvl: 1, cmp: true,
    needs: ['cable'], stress: ['shoulder'],
    primary: ['lats'], secondary: ['biceps', 'rear_delts', 'forearms', 'traps'],
    summary: 'A seated vertical pull. The easiest way to build the pulling strength and width of the lats.',
    anchor: { j: 'pelvis', x: 400, y: GY - 98 },
    base: { T: -14, th: 88, kf: 90, ft: 90 },
    equip: [{ k: 'bench', seat: true, noBack: true }, { k: 'cable', from: [388, 40] }, { k: 'bar-handle' }],
    keys: [
      { n: 'Arms extended', p: { ua: 172, ef: 2, al: 1 }, eff: 0.35, cue: 'Hands just outside shoulder width, lean back slightly, shoulders away from your ears.' },
      { n: 'Pull', p: { ua: 83, ef: 78, al: 0.94 }, eff: 0.85, t: 1.2 },
      { n: 'Bar to upper chest', p: { ua: -5, ef: 155, al: 0.88, T: -18 }, eff: 1, t: 1.1, hold: 0.7, cue: 'Drive your elbows down and back, chest up, bar to your collarbone.' },
    ],
    steps: [
      'Adjust the thigh pad so your legs are locked in. Grab the bar just outside shoulder width.',
      'Lean back about 10–15° and lift your chest.',
      'Pull the bar down to your upper chest, driving your elbows down toward your hips.',
      'Slowly let the bar rise until your arms are fully straight and your lats are stretched.',
    ],
    cues: ['Elbows down to your hips', 'Chest up to the bar', 'Don\'t shrug'],
    mistakes: [
      ['Leaning way back and rocking', 'Keep a slight lean and let the lats do the work.'],
      ['Pulling behind the neck', 'Pull to the front; behind the neck stresses the shoulders.'],
    ],
    breathe: 'Exhale as you pull, inhale as the bar rises.', tempo: '1-1-3-0', rest: 90, alt: ['pull-up', 'seated-row'],
    tips: 'Think of the hands as hooks: drive with your elbows rather than squeezing the bar.',
  }),

  mk({
    id: 'seated-row', name: 'Seated Cable Row', cat: 'Back', pattern: 'hpull', lvl: 1, cmp: true,
    needs: ['cable'], stress: [],
    primary: ['lats', 'traps'], secondary: ['rear_delts', 'biceps', 'lower_back', 'forearms'],
    summary: 'A supported horizontal pull that builds mid-back thickness with a stable torso.',
    anchor: { j: 'pelvis', x: 300, y: GY - 92 },
    base: { T: 4, th: 90, kf: 0, ft: 100, foot: { r: 'world', x: 440, y: GY - 62, b: -1 } },
    equip: [{ k: 'foot-plate', x: 456 }, { k: 'cable', from: [660, 'hand'], tower: 'ground' }, { k: 'bar-handle' }],
    keys: [
      { n: 'Reach', p: { ua: 88, ef: 2, T: 12 }, eff: 0.35, cue: 'Arms long, a slight stretch in the lats. Chest tall.' },
      { n: 'Row', p: { ua: 32, ef: 58, T: 4 }, eff: 0.8, t: 1.0 },
      { n: 'Squeeze', p: { ua: -20, ef: 108, T: -2 }, eff: 1, t: 0.9, hold: 0.7, cue: 'Handle to your belly button, shoulder blades pinched, torso upright.' },
    ],
    steps: [
      'Sit with your feet on the plate, knees slightly bent. Grab the handle with straight arms and sit tall.',
      'Start the row by pulling your shoulder blades back, then drive your elbows past your torso.',
      'Pull the handle to your belly button and squeeze.',
      'Let your arms extend slowly, allowing your shoulders to protract slightly for a full stretch.',
    ],
    cues: ['Chest up', 'Elbows past the ribs', 'Squeeze for a beat'],
    mistakes: [
      ['Using your lower back to swing', 'Keep your torso upright; the weight should be controllable.'],
      ['Shrugging the shoulders', 'Keep them down and away from your ears.'],
    ],
    breathe: 'Exhale as you row, inhale as you reach.', tempo: '1-1-2-0', rest: 90, alt: ['barbell-row', 'lat-pulldown'],
    tips: 'Try a neutral grip handle; it\'s often kinder on the elbows and wrists.',
  }),

  mk({
    id: 'dumbbell-curl', name: 'Standing Dumbbell Curl', cat: 'Arms', pattern: 'curl', lvl: 1, cmp: false,
    needs: ['dumbbell'], stress: ['elbow', 'wrist'],
    primary: ['biceps'], secondary: ['forearms', 'front_delts'],
    summary: 'Curl the weight with the elbows pinned. The most direct biceps builder.',
    anchor: STAND,
    base: { T: 2, th: 0, kf: 0, ft: 90, ua: 3 },
    equip: [{ k: 'dumbbell' }],
    keys: [
      { n: 'Arms down', p: { ef: 4 }, eff: 0.3, cue: 'Palms forward, elbows by your ribs.' },
      { n: 'Curl', p: { ef: 70 }, eff: 0.85, t: 0.9 },
      { n: 'Top squeeze', p: { ef: 148 }, eff: 1, t: 0.8, hold: 0.7, cue: 'Squeeze the biceps hard, keep the elbow still.' },
    ],
    steps: [
      'Stand tall with a dumbbell in each hand, palms facing forward and elbows by your sides.',
      'Curl the weights up, keeping your elbows pinned to your ribs.',
      'Squeeze at the top for a second.',
      'Lower under control until your arms are straight.',
    ],
    cues: ['Elbows pinned', 'Squeeze at the top', 'Lower in 3 seconds'],
    mistakes: [
      ['Swinging the torso', 'Brace your abs and pick a lighter weight.'],
      ['Elbows drifting forward', 'Keep them at your sides so your biceps stay under tension.'],
    ],
    breathe: 'Exhale curling, inhale lowering.', tempo: '1-1-3-0', rest: 60, alt: ['seated-row', 'pull-up'],
    tips: 'Alternate arms or curl both: pick whichever lets you focus on squeezing.',
  }),

  mk({
    id: 'face-pull', name: 'Cable Face Pull', cat: 'Shoulders', pattern: 'rear', lvl: 1, cmp: false,
    needs: ['cable'], stress: [],
    primary: ['rear_delts', 'rotator_cuff'], secondary: ['traps', 'side_delts'],
    summary: 'Pull a rope toward your face with high elbows. Strengthens the rear delts and the cuff that keeps shoulders healthy.',
    anchor: { j: 'ankle', x: 340, y: GY - 11.5 },
    base: { T: -3, th: 0, kf: 0, ft: 90 },
    equip: [{ k: 'cable', from: [610, 152], tower: 'ground' }, { k: 'bar-handle' }],
    keys: [
      { n: 'Arms forward', p: { ua: 88, ef: 0, al: 1 }, eff: 0.3, cue: 'Rope at head height, arms straight, ribs down.' },
      { n: 'Pull apart', p: { ua: 10, ef: 60, al: 0.82 }, eff: 0.75, t: 1.0 },
      { n: 'Elbows high', p: { ua: -75, ef: 122, al: 0.66 }, eff: 1, t: 1.0, hold: 0.7, cue: 'Pull the rope to your face and rotate your hands back. Elbows stay high.' },
    ],
    steps: [
      'Set a rope on a high cable at about head height. Take a step back so the weight is held.',
      'Pull the rope toward your face, splitting it apart as your hands travel back.',
      'Finish with your elbows high and your hands beside your ears (a "double biceps" finish).',
      'Return slowly and keep your ribs from flaring.',
    ],
    cues: ['Pull apart', 'Elbows high', 'Thumbs back toward your ears'],
    mistakes: [
      ['Too heavy: leaning back', 'Go lighter; this is a rear delt and cuff exercise.'],
      ['Elbows dropping', 'Keep them at or above wrist height for the whole rep.'],
    ],
    breathe: 'Exhale as you pull, inhale on the return.', tempo: '1-2-2-0', rest: 60, alt: ['front-raise', 'seated-row'],
    tips: 'Great to superset with presses; 2–3 sets of 12–20 reps work well.',
  }),

  mk({
    id: 'dumbbell-shrug', name: 'Dumbbell Shrug', cat: 'Back', pattern: 'shrug', lvl: 1, cmp: false,
    needs: ['dumbbell'], stress: ['neck'],
    primary: ['traps'], secondary: ['forearms'],
    summary: 'Elevate the shoulders straight up to load the upper traps.',
    anchor: STAND,
    base: { T: 0, th: 0, kf: 0, ft: 90, ua: -1, ef: 3 },
    equip: [{ k: 'dumbbell' }],
    keys: [
      { n: 'Shoulders down', p: { sh: 0 }, eff: 0.3, cue: 'Arms long, shoulders relaxed down.' },
      { n: 'Shrug', p: { sh: 11 }, eff: 1, t: 0.8, hold: 0.9, cue: 'Lift your shoulders straight up toward your ears and hold.' },
    ],
    steps: [
      'Stand tall with a dumbbell in each hand, arms by your sides.',
      'Lift your shoulders straight up toward your ears as high as possible.',
      'Pause for 1–2 seconds at the top, then lower slowly.',
    ],
    cues: ['Straight up, not rolled', 'Hold at the top', 'Long neck'],
    mistakes: [
      ['Rolling the shoulders', 'Roll adds nothing; lift straight up and down.'],
      ['Bending the elbows to help', 'Keep your arms straight; the traps do the work.'],
    ],
    breathe: 'Exhale as you shrug, inhale as you lower.', tempo: '1-2-2-0', rest: 60, alt: ['face-pull', 'overhead-press'],
    tips: 'Use straps if your grip fails first.',
  }),

  /* ============================================================ CORE */
  mk({
    id: 'plank', name: 'Forearm Plank', cat: 'Core', pattern: 'core', lvl: 1, cmp: false, iso: true,
    needs: [], stress: ['shoulder'],
    primary: ['abs', 'obliques'], secondary: ['glutes', 'front_delts', 'lower_back', 'quads'],
    summary: 'Hold a rigid body line to train the abs to resist sagging. The core foundation for every lift.',
    anchor: { j: 'toe', x: 150, y: GY },
    base: { kf: 0, ft: 25, ua: 0, ef: 90 },
    equip: [{ k: 'floor-mat', x0: 130, x1: 600 }],
    keys: [
      { n: 'Set position', p: { T: 80, th: -80, hd: -2 }, eff: 0.55, hold: 1.2, cue: 'Elbows under shoulders. Body in one straight line from head to heels.' },
      { n: 'Brace harder', p: { T: 79.2, th: -79.2, hd: -4 }, eff: 1, t: 1.2, hold: 1.2, cue: 'Squeeze your glutes and pull your elbows toward your toes without moving.' },
    ],
    steps: [
      'Place your forearms on the floor with elbows under shoulders. Rise onto your toes.',
      'Squeeze your glutes, tuck your pelvis slightly, and brace your abs as if bracing for a punch.',
      'Keep your body in a straight line from head to heels. Look at the floor just beyond your hands.',
      'Hold for 20–60 seconds, breathing steadily. Stop when your hips start to sag.',
    ],
    cues: ['Squeeze the glutes', 'Ribs down', 'Pull elbows toward toes'],
    mistakes: [
      ['Sagging hips', 'Squeeze your glutes and tuck your pelvis. End the set when you can\'t hold it.'],
      ['Pike (hips high)', 'Lower the hips until your body forms one line.'],
    ],
    breathe: 'Breathe steadily; don\'t hold your breath.', tempo: 'Hold 20–60 s', rest: 60, alt: ['dead-bug', 'crunch'],
    tips: 'Three 30 second holds with perfect form beat one sloppy 90 second hold.',
  }),

  mk({
    id: 'crunch', name: 'Floor Crunch', cat: 'Core', pattern: 'core', lvl: 1, cmp: false,
    needs: [], stress: ['neck'],
    primary: ['abs'], secondary: ['obliques', 'hip_flexors'],
    summary: 'Curl your ribcage toward your pelvis. A short, strict range that targets the rectus abdominis.',
    anchor: { j: 'pelvis', x: 420, y: GY - 26 },
    base: { T: -90, ft: 90, th: 0, foot: { r: 'world', x: 502, y: GY - 11.5, b: -1 }, hand: { r: 'head', x: 4, y: 14, b: -1 } },
    equip: [{ k: 'floor-mat', x0: 150, x1: 640 }],
    keys: [
      { n: 'Lying', p: { T: -90, hd: 4 }, eff: 0.2, cue: 'Feet flat, lower back gently pressed into the floor.' },
      { n: 'Curl up', p: { T: -78, hd: 14 }, eff: 0.8, t: 1.0 },
      { n: 'Peak crunch', p: { T: -66, hd: 20 }, eff: 1, t: 0.9, hold: 0.7, cue: 'Ribs toward hips. Short range, exhale hard.' },
    ],
    steps: [
      'Lie on your back with your knees bent and feet flat. Lightly place your fingertips behind your head.',
      'Tuck your ribs toward your pelvis and curl your upper back off the floor.',
      'Pause at the top and exhale fully, squeezing your abs.',
      'Lower back down slowly without relaxing completely.',
    ],
    cues: ['Ribs to hips', 'Exhale at the top', 'Chin off your chest'],
    mistakes: [
      ['Pulling on the neck', 'Use fingertips only; lead with your ribs.'],
      ['Sitting all the way up', 'A crunch is a short curl; sit-ups bring in the hip flexors.'],
    ],
    breathe: 'Exhale on the way up; inhale on the way down.', tempo: '1-1-2-0', rest: 45, alt: ['dead-bug', 'plank'],
    tips: 'Hold a plate on your chest once 20 reps become easy.',
  }),

  mk({
    id: 'hanging-leg-raise', name: 'Hanging Leg Raise', cat: 'Core', pattern: 'core', lvl: 3, cmp: false,
    needs: ['pullup_bar'], stress: ['shoulder', 'lower_back'],
    primary: ['abs', 'hip_flexors'], secondary: ['forearms', 'lats', 'obliques'],
    summary: 'Hang from a bar and raise the legs. Heavily loads the lower abs and hip flexors.',
    anchor: { j: 'hand', x: 384, y: 50 },
    base: { T: -2, ft: 70, ua: 180, ef: 0, kf: 0, kf2: 0 },
    equip: [{ k: 'pullbar', x: 384, y: 50 }],
    keys: [
      { n: 'Dead hang', p: { th: 6, th2: 6, ft: 60 }, eff: 0.25, cue: 'Active hang, shoulders pulled down, legs together.' },
      { n: 'Lift', p: { th: 50, th2: 50, T: -5, ft: 90 }, eff: 0.8, t: 1.1 },
      { n: 'Legs parallel', p: { th: 92, th2: 92, T: -9, ft: 100 }, eff: 1, t: 1.0, hold: 0.6, cue: 'Curl your pelvis up at the top so your abs, not just your hips, do the work.' },
    ],
    steps: [
      'Hang from a pull-up bar with an overhand grip, shoulders pulled down.',
      'Brace your abs and raise your straight (or slightly bent) legs until they\'re parallel to the floor or higher.',
      'Curl your pelvis up at the top to engage your abs.',
      'Lower slowly without swinging.',
    ],
    cues: ['No swinging', 'Curl the pelvis up', 'Slow lowering'],
    mistakes: [
      ['Swinging with momentum', 'Pause at the bottom before each rep.'],
      ['Only hip flexors working', 'Tilt your pelvis backward at the top so abs finish the movement.'],
    ],
    breathe: 'Exhale as you lift, inhale as you lower.', tempo: '2-1-3-0', rest: 75, alt: ['plank', 'crunch'],
    tips: 'Bend your knees to make it easier; add ankle weights to make it harder.',
  }),

  mk({
    id: 'dead-bug', name: 'Dead Bug', cat: 'Core', pattern: 'core', lvl: 1, cmp: false,
    needs: [], stress: [],
    primary: ['abs'], secondary: ['hip_flexors', 'obliques', 'front_delts'],
    summary: 'Extend opposite arm and leg while keeping your lower back glued to the floor. Trains anti-extension core control.',
    anchor: { j: 'pelvis', x: 440, y: GY - 26 },
    base: { T: -90, hd: 6, ft: 90, ft2: 90, th: 180, kf: 90, th2: 180, kf2: 90, ua: 180, ef: 0, ua2: 180, ef2: 0 },
    seq: [0, 1, 0, 2],
    equip: [{ k: 'floor-mat', x0: 150, x1: 650 }],
    keys: [
      { n: 'Tabletop', p: {}, eff: 0.5, cue: 'Hips and knees at 90°, arms up. Low back pressed into the floor.' },
      { n: 'Reach', p: { ua: 270, th2: 100, kf2: 0, ft2: 100 }, eff: 1, t: 1.5, hold: 0.5, cue: 'Extend opposite arm and leg slowly, without letting your back arch.' },
      { n: 'Switch', p: { ua2: 270, th: 100, kf: 0, ft: 100 }, eff: 1, t: 1.5, hold: 0.5, cue: 'Return to tabletop, then switch sides.' },
    ],
    steps: [
      'Lie on your back with your arms pointing to the ceiling and your hips and knees at 90°.',
      'Press your lower back gently into the floor and keep it there for the whole set.',
      'Slowly reach one arm overhead and the opposite leg out long, hovering above the floor.',
      'Return to the start and switch sides. If your back arches, shorten the range.',
    ],
    cues: ['Back glued to the floor', 'Slow and silent', 'Exhale as you extend'],
    mistakes: [
      ['Lower back arching', 'Shorten your range or keep the extended foot higher.'],
      ['Moving too fast', 'Take 3–4 seconds per extension.'],
    ],
    breathe: 'Exhale as you extend, inhale as you return.', tempo: '3-1-3-0', rest: 45, alt: ['plank', 'crunch'],
    tips: 'If the standard version is too easy, hold a light dumbbell in each hand.',
  }),
];


// Dumbbell variations derived from the barbell originals (same movement pattern, new text).
const derive = (id, over) => { const b = EXERCISES.find((x) => x.id === id); EXERCISES.push({ ...b, ...over }); };
derive('bench-press', {
  id: 'dumbbell-bench-press', name: 'Dumbbell Bench Press', lvl: 1, needs: ['dumbbell', 'bench'], stress: ['shoulder'],
  summary: 'A flat press with dumbbells: a longer range of motion, a natural path and no barbell required.',
  equip: [{ k: 'bench', ext: 42, over: 14 }, { k: 'dumbbell' }], rest: 100, alt: ['incline-db-press', 'push-up'],
  tips: 'Kick the dumbbells up with your knees to get them into position safely.',
  steps: [
    'Sit with the dumbbells on your thighs, lie back and kick them up to chest height.',
    'Pinch your shoulder blades together and plant your feet.',
    'Press the dumbbells up until your arms are straight over your shoulders.',
    'Lower with control until your elbows are just below the bench and you feel a chest stretch.',
  ],
  cues: ['Shoulder blades pinned', 'Wrists over elbows', 'Elbows ~45–60°'],
});
derive('barbell-row', {
  id: 'dumbbell-row', name: 'Bent-Over Dumbbell Row', lvl: 1, needs: ['dumbbell'], stress: ['lower_back'],
  summary: 'Row two dumbbells from a hinged position. A back builder you can do with almost no equipment.',
  equip: [{ k: 'dumbbell' }], rest: 90, alt: ['seated-row', 'lat-pulldown'],
  tips: 'Rest your forehead on an incline bench for a chest-supported version that spares the lower back.',
  steps: [
    'Hold a dumbbell in each hand and hinge at the hips until your torso is about 45° above horizontal, back flat.',
    'Let the dumbbells hang beneath your shoulders with arms straight.',
    'Row them toward your lower ribs, driving your elbows back and squeezing your shoulder blades.',
    'Lower under control to a full stretch without changing your torso angle.',
  ],
});
derive('overhead-press', {
  id: 'dumbbell-shoulder-press', name: 'Standing Dumbbell Shoulder Press', lvl: 1, needs: ['dumbbell'],
  summary: 'Press dumbbells overhead. Each arm works independently, which is kinder to the shoulders than a fixed bar.',
  equip: [{ k: 'dumbbell' }], rest: 90, alt: ['front-raise', 'incline-db-press'],
  tips: 'Seated with a back pad takes your lower back out of the equation.',
  steps: [
    'Hold the dumbbells at shoulder height, palms forward, elbows slightly in front of your body.',
    'Squeeze your glutes and brace your abs.',
    'Press the dumbbells straight up until your arms are locked out over your shoulders.',
    'Lower with control back to shoulder height.',
  ],
});

// Bodyweight staples so no-equipment plans have real variety.
derive('goblet-squat', {
  id: 'bodyweight-squat', name: 'Bodyweight Squat', lvl: 1, needs: [], stress: ['knee'], rest: 60, equip: [], alt: ['bodyweight-lunge', 'glute-bridge'],
  summary: 'The squat pattern with nothing but your body. Perfect for learning depth, balance and bracing.',
  tips: 'Slow it down: 3 seconds down, 2 second pause at the bottom, makes bodyweight surprisingly hard.',
  steps: [
    'Stand with feet shoulder-width, toes slightly out, hands clasped in front of your chest.',
    'Brace your abs and sit down and back, pushing your knees out over your toes.',
    'Go as deep as you can while keeping your heels down and your back neutral.',
    'Drive through your whole foot to stand.',
  ],
  mistakes: [['Heels lifting', 'Sit back more, or place thin plates under your heels.'], ['Knees caving', 'Push your knees out in line with your toes.']],
});
derive('reverse-lunge', {
  id: 'bodyweight-lunge', name: 'Bodyweight Reverse Lunge', lvl: 1, needs: [], rest: 60, equip: [], alt: ['bodyweight-squat', 'glute-bridge'],
  summary: 'Step back into a lunge using only bodyweight. A knee-friendly single-leg builder.',
  tips: 'Hold a wall or rail with one hand while you learn the balance.',
});
derive('hip-thrust', {
  id: 'glute-bridge', name: 'Glute Bridge', lvl: 1, cmp: false, needs: [], stress: [], rest: 60, alt: ['bodyweight-squat', 'bodyweight-lunge'],
  summary: 'Lift your hips from the floor. The simplest way to wake up the glutes without equipment.',
  anchor: { j: 'shoulder', x: 250, y: GY - 28 },
  base: { ft: 90, hd: 0, foot: { r: 'world', x: 432, y: GY - 11.5, b: -1 }, ua: 80, ef: 0 },
  equip: [{ k: 'floor-mat', x0: 130, x1: 640 }],
  keys: [
    { n: 'Hips down', p: { T: -92 }, eff: 0.25, cue: 'Lie on your back, knees bent, feet flat, arms by your sides.' },
    { n: 'Lift', p: { T: -106 }, eff: 0.8, t: 1.1 },
    { n: 'Squeeze', p: { T: -119 }, eff: 1, t: 1.0, hold: 0.9, cue: 'Hips high, ribs down, squeeze your glutes. Body in a line from shoulders to knees.' },
  ],
  steps: [
    'Lie on your back with your knees bent and feet flat, hip-width apart.',
    'Tuck your ribs down and push through your heels to lift your hips.',
    'Squeeze your glutes at the top until your body forms a straight line from shoulders to knees.',
    'Lower slowly and repeat.',
  ],
  cues: ['Push through your heels', 'Ribs down', 'Squeeze at the top'],
  mistakes: [['Arching the lower back', 'Tuck your ribs down; finish with a glute squeeze, not by overextending.'], ['Feet too far away', 'Move your feet in until your shins are vertical at the top.']],
  tempo: '2-2-1-0', tips: 'Make it harder with a single-leg version or by placing a dumbbell on your hips.',
});

export const EXERCISE_MAP = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
export const CATEGORIES = ['Legs', 'Chest', 'Back', 'Shoulders', 'Arms', 'Core'];

// Words people use for muscle groups, used by the coach to understand free text.
export const MUSCLE_SYNONYMS = {
  chest: ['chest', 'pec', 'pecs', 'pectoral', 'pectorals'],
  front_delts: ['front delt', 'front delts', 'anterior delt'],
  side_delts: ['side delt', 'side delts', 'lateral delt', 'medial delt', 'shoulder width', 'boulder shoulders', 'capped shoulders'],
  rear_delts: ['rear delt', 'rear delts', 'back delt', 'posterior delt'],
  rotator_cuff: ['rotator', 'cuff'],
  traps: ['trap', 'traps', 'trapezius'],
  lats: ['lat', 'lats', 'latissimus', 'back width', 'v-taper', 'v taper'],
  lower_back: ['lower back', 'erector', 'spinal erector'],
  biceps: ['bicep', 'biceps', 'guns'],
  triceps: ['tricep', 'triceps'],
  forearms: ['forearm', 'forearms', 'grip'],
  abs: ['abs', 'six pack', 'six-pack', 'abdominal', 'abdominals', 'core', 'stomach'],
  obliques: ['oblique', 'obliques', 'love handles'],
  glutes: ['glute', 'glutes', 'butt', 'booty', 'bum'],
  quads: ['quad', 'quads', 'quadriceps', 'thigh', 'thighs'],
  hamstrings: ['hamstring', 'hamstrings'],
  adductors: ['adductor', 'adductors', 'inner thigh'],
  hip_flexors: ['hip flexor', 'hip flexors'],
  calves: ['calf', 'calves'],
};
export const GROUP_SYNONYMS = {
  Chest: ['chest'], Back: ['back'], Shoulders: ['shoulder', 'shoulders', 'delts'], Arms: ['arm', 'arms'],
  Core: ['core', 'abs'], Legs: ['leg', 'legs', 'lower body'],
};
