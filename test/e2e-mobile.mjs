import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require(process.env.PW_PATH || 'playwright');
const base = process.env.BASE; const out = process.env.OUT || '/tmp/mob'; import fs from 'node:fs'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(); const errs = [];
const ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'allow' }); const p = await ctx.newPage();
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
const ov = async (n) => { const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) errs.push(`overflow ${x}px on ${n}`); };
await p.goto(base + '/'); await p.waitForSelector('.hero .rig'); await p.waitForTimeout(900); await p.screenshot({ path: out + '/1-home.png' }); await ov('home');
// service worker + manifest
await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500);
const man = await p.evaluate(async () => { const m = await (await fetch('/manifest.webmanifest')).json(); return { name: m.short_name, display: m.display, icons: m.icons.length, shortcuts: m.shortcuts.length }; }); console.log('manifest', man);
console.log('sw controlled:', await p.evaluate(() => !!navigator.serviceWorker.controller));
// ask coach by tapping
await p.tap('.examples .chip >> nth=1'); await p.waitForSelector('.picks', { timeout: 15000 }); await p.waitForTimeout(400); await p.screenshot({ path: out + '/2-recs.png' }); await ov('recs');
await p.tap('.tabbar a[data-nav=library]'); await p.waitForSelector('.grid .ex-card'); await p.waitForTimeout(500); await p.screenshot({ path: out + '/3-library.png' }); await ov('library');
await p.tap('.ex-card >> nth=2'); await p.waitForSelector('.stage-main .rig'); await p.waitForTimeout(1300); await p.screenshot({ path: out + '/4-exercise.png' }); await ov('exercise');
await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(300); await p.screenshot({ path: out + '/5-exercise-b.png' });
await p.tap('.tabbar a[data-nav=account]'); await p.waitForSelector('.acct'); await p.screenshot({ path: out + '/6-account.png' }); await ov('account');
// OFFLINE: library + exercise must still load from cache; coach must degrade gracefully
await ctx.setOffline(true);
await p.goto(base + '/#/library'); await p.reload(); await p.waitForSelector('.grid .ex-card', { timeout: 8000 }); console.log('offline library cards:', await p.locator('.ex-card').count());
await p.goto(base + '/#/exercise/deadlift'); await p.waitForSelector('.stage-main .rig'); console.log('offline exercise ok');
await p.goto(base + '/#/'); await p.fill('.ask textarea', 'plan'); await p.tap('.ask .btn'); await p.waitForSelector('text=offline', { timeout: 8000 }); await p.screenshot({ path: out + '/7-offline.png' });
console.log('errors:', errs.filter((e) => !/Failed to load resource|net::ERR|Failed to fetch/.test(e)).length ? errs : 'none'); await b.close();
