# Sinew — the anatomy of training

Animated anatomical figures that show **which muscles every exercise works and how to perform it**, a coach you
can ask for programs or exercise picks (personalised through your account), live web research via **Parallel
Search**, and one-tap hand-off to **Reprise**.

```bash
npm start                      # http://localhost:3000  (Node >= 20, zero dependencies)
npm test                       # API, planner, auth, Reprise + Parallel integration tests
```

## On your phone

Sinew is an installable app (PWA): its own home-screen icon, full-screen launch with no browser bars, a thumb-reach
tab bar, long-press shortcuts (Ask the coach / Library / Programs), the screen stays awake while you follow a form
guide, and the library + every exercise animation work **offline**. Only the coach and Reprise sync need a connection.

### Deploy (about 3 minutes)

`render.yaml` and `fly.toml` are included. Easiest is Render, which gives you an HTTPS URL to open on your phone:

```bash
cd sinew && git init && git add -A && git commit -m "Sinew"
gh repo create sinew --private --source=. --push
```
then open `https://render.com/deploy?repo=https://github.com/<you>/sinew`, press **Apply**, and open the URL it gives you.
The default `render.yaml` is the **free** plan: no disk, and it sleeps when idle (first request after a nap takes ~30–60 s;
the installed app still opens instantly from its offline cache). Accounts last until the next restart/redeploy. For
permanent accounts use a paid plan with a disk at `/data`.
Add `PARALLEL_API_KEY` (and `REPRISE_API_URL`) when prompted, or later under Environment. Accounts are stored on the
1 GB disk mounted at `/data`. Prefer Fly.io? `fly launch --no-deploy --copy-config && fly volumes create sinew_data --size 1 && fly deploy`.

1. **Put it on the internet over HTTPS** (phones only allow install + offline on HTTPS). Any Node host works:
   `Dockerfile` included (mount a volume at `/data` so accounts survive deploys; set `PARALLEL_API_KEY`,
   `REPRISE_API_URL`). Secure cookies switch on automatically behind an HTTPS proxy.
2. **Open the URL on your phone**, then
   - *Android / Chrome:* tap the **Install app** button in Sinew's header (or Chrome menu → Install app).
   - *iPhone / Safari:* tap **Install app** for the 3-step guide (Share → Add to Home Screen).
3. Launch from the icon. Done.

Just trying it at home? `npm start` prints a `http://192.168.x.x:3000` address you can open on the same Wi-Fi. It
works as a normal mobile site there, but install-as-app and offline need HTTPS.

## Configuration (environment variables)

| Variable | Purpose |
|---|---|
| `PORT` | default `3000` |
| `DATA_DIR` | where accounts live (`data/db.json`, `data/secret.key`), default `./data` |
| `SECURE_COOKIES=1` | set behind HTTPS |
| `SINEW_SECRET` | long random string that encrypts stored Reprise tokens (use on hosts without a persistent disk) |
| `PARALLEL_API_KEY` | enables live research. Without it the coach still works from the built-in library and says search is offline |
| `REPRISE_API_URL` | base URL of your Reprise backend. Unset = export-only mode (file / copy / deep link) |
| `REPRISE_LOGIN_PATH` | default `/auth/login` — `POST {email,password}` → `{token}` |
| `REPRISE_IMPORT_PATH` | default `/v1/workouts/import` — `POST` payload below, `Authorization: Bearer <token>` |
| `REPRISE_PROFILE_PATH` | default `/v1/me` — `GET`, used to pull goal / level / days into Sinew |
| `REPRISE_DEEPLINK` | default `reprise://import` — opens the app with `?payload=<base64url JSON>` |

**I don't know Reprise's real API**, so those paths and the payload are assumptions you can change without code:
adjust the env vars, or edit `toPayload()` / `mapProfile()` in `lib/reprise.js` (the only Reprise-specific file).
Try the flow locally with the bundled stand-in: `node dev/mock-reprise.js` then
`REPRISE_API_URL=http://localhost:4010 npm start` (Reprise password: `correct-horse`).

### Export payload (`sinew.workout.v1`)
```json
{ "schema": "sinew.workout.v1", "source": "sinew", "name": "4-day muscle-building plan", "notes": "",
  "workouts": [{ "name": "Day 1 · Upper A", "order": 1, "exercises": [{
    "order": 1, "externalId": "bench-press", "name": "Barbell Bench Press", "category": "Chest",
    "primaryMuscles": ["chest"], "secondaryMuscles": ["triceps","front_delts"], "equipment": ["barbell","bench"],
    "notes": "", "sets": [{ "repsMin": 6, "repsMax": 10, "targetWeight": null, "restSeconds": 120, "rpe": "RPE 7–8", "durationSeconds": null }] }] }] }
```

## How it fits together

- `public/js/figure.js` — the engine. A side-view skeleton (forward kinematics + two-bone IK) with muscle overlays
  attached to each bone, a keyframe `Player`, and a front/back anatomy atlas with hover + click.
- `public/js/exercises.js` — the library (32 exercises): poses, muscles, steps, cues, mistakes, tempo, breathing,
  joint stress and equipment needs. Shared by browser and server.
- `lib/planner.js` — reads plain English ("4 day plan, bad knees, dumbbells only"), merges it with the account
  profile, then selects exercises / builds a split respecting equipment, injuries, level, goal and time.
  Follow-up chips ("Make it 3 days") reuse the previous constraints.
- `lib/parallel.js` — runs two searches **concurrently** per request (exercise selection + programming/safety) using
  `POST /v1/search`. Only generic terms (goal, muscles, limitations) are sent — never name, email or account data.
- `server.js` — accounts (scrypt-hashed passwords, httpOnly session cookie, rate limits, CSRF header, CSP),
  profiles, saved programs, favourites, Reprise link/send/pull. Reprise tokens are AES-256-GCM encrypted at rest.

### Adding an exercise
Append to `EXERCISES` in `public/js/exercises.js`. Angles are documented at the top of that file. Preview every
pose at once with `PW_PATH=<global playwright> node test/shot.mjs . "k=last&cols=4" out.png` (uses `test/sheet.html`).

## Known limits
- The side view can't show movements in the frontal plane (lateral raises, flys), so those aren't in the library yet.
- The JSON-file store suits one node; swap `lib/db.js` for SQLite/Postgres to scale out.
- Coaching is rule-based over the library plus web research excerpts; it is not medical advice.
