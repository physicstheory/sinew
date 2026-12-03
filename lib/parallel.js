// Parallel Search (https://docs.parallel.ai/search/search-quickstart) client.
// Two independent searches run concurrently: one about exercise selection, one about
// programming / safety. Only generic training terms (goal, muscles, limitations) are sent,
// never the user's name, email or account data.
const ENDPOINT = process.env.PARALLEL_API_URL || 'https://api.parallel.ai/v1/search';
const cache = new Map();

const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : s; };

async function one(body, key, signal) {
  const r = await fetch(ENDPOINT, {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', 'x-api-key': key },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Parallel Search ${r.status}`);
  return r.json();
}

export function buildSearches(c) {
  const goal = { muscle: 'muscle hypertrophy', strength: 'strength', fat_loss: 'fat loss', endurance: 'muscular endurance', general: 'general fitness' }[c.goal] || 'general fitness';
  const target = c.muscleLabels?.length ? c.muscleLabels.join(' ') : (c.groups?.join(' ') || 'full body');
  const inj = c.injuries?.length ? c.injuries.map((i) => i.replace('_', ' ')).join(' ') : '';
  const level = c.level || 'intermediate';
  const searches = [{
    objective: `Evidence-based best exercises for ${target} for ${goal}${inj ? `, with safe modifications for ${inj} pain` : ''}. Prefer sports science, physiotherapy and strength coaching sources.`,
    search_queries: [`best exercises ${target} ${goal}`, `${target} exercise EMG activation study`, inj ? `${target} exercises ${inj} pain modification` : `${target} exercise technique tips`],
  }];
  if (c.intent === 'program') {
    searches.push({
      objective: `Evidence-based weekly training volume, frequency and progression for a ${level} lifter training ${c.days || 3} days per week for ${goal}.`,
      search_queries: [`${goal} weekly sets per muscle evidence`, `${level} ${c.days || 3} day training split`, 'progressive overload double progression'],
    });
  } else {
    searches.push({
      objective: `Common technique mistakes and coaching cues for the best ${target} exercises, and recommended sets and reps for ${goal}.`,
      search_queries: [`${target} exercise form mistakes`, `${goal} sets reps recommendations`],
    });
  }
  return searches;
}

export async function research(c, { key = process.env.PARALLEL_API_KEY, timeoutMs = 12000 } = {}) {
  if (!key) return { live: false, sources: [], reason: 'PARALLEL_API_KEY is not set' };
  const searches = buildSearches(c);
  const ck = JSON.stringify(searches);
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.t < 6 * 3600e3) return hit.v;
  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const settled = await Promise.allSettled(searches.map((s) =>
      one({ ...s, mode: 'fast', advanced_settings: { max_results: 6 } }, key, ac.signal)));
    const seen = new Set(); const sources = [];
    for (const s of settled) {
      if (s.status !== 'fulfilled') continue;
      for (const r of s.value.results || []) {
        let host; try { host = new URL(r.url).hostname.replace(/^www\./, ''); } catch { continue; }
        if (seen.has(r.url)) continue; seen.add(r.url);
        sources.push({ title: clip(r.title, 120), url: r.url, host, excerpt: clip((r.excerpts || [])[0], 340) });
      }
    }
    const v = sources.length
      ? { live: true, sources: sources.slice(0, 6) }
      : { live: false, sources: [], reason: settled.find((s) => s.status === 'rejected')?.reason?.message || 'No results' };
    if (v.live) cache.set(ck, { t: Date.now(), v });
    return v;
  } catch (e) {
    return { live: false, sources: [], reason: e.name === 'AbortError' ? 'Search timed out' : e.message };
  } finally { clearTimeout(to); }
}
