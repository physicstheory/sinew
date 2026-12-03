import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_PATH || 'playwright');
const base = process.env.BASE; const out = process.env.OUT || '/tmp/e2e2';
import fs from 'node:fs'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(); const errs = [];
const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } }); const p = await ctx.newPage();
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await p.goto(base + '/#/account'); await p.waitForSelector('.acct');
await p.click('.seg button:nth-child(2)'); await p.fill('input[aria-label="Name"]', 'Lin'); await p.fill('input[aria-label="Email"]', `lin${Date.now()}@example.com`); await p.fill('input[aria-label="Password"]', 'password123'); await p.click('button[type=submit]');
await p.waitForSelector('#acctBtn:has-text("Lin")'); await p.goto(base + '/#/account'); await p.waitForSelector('input[aria-label="Reprise email"]');
await p.fill('input[aria-label="Reprise email"]', 'lin@reprise.app'); await p.fill('input[aria-label="Reprise password"]', 'wrong'); await p.click('text=Link Reprise'); await p.waitForSelector('.err:has-text("Invalid credentials")');
await p.fill('input[aria-label="Reprise password"]', 'correct-horse'); await p.click('text=Link Reprise'); await p.waitForSelector('text=Linked'); await p.screenshot({ path: out + '/linked.png' });
// ask coach, send a program day
await p.goto(base + '/#/'); await p.fill('.ask textarea', '3 day full body plan, bodyweight only'); await p.click('.ask .btn'); await p.waitForSelector('.reply .days', { timeout: 15000 });
await p.click('text=Send this day >> nth=0'); await p.waitForSelector('.modal:has-text("Sent")'); await p.screenshot({ path: out + '/sent.png' });
// add to tray + send
await p.keyboard.press('Escape'); await p.goto(base + '/#/exercise/pull-up'); await p.click('text=+ Add to workout'); await p.click('#trayBtn'); await p.waitForSelector('.drawer .tray-item'); await p.screenshot({ path: out + '/tray.png' });
await p.click('.drawer >> text=Send to Reprise'); await p.waitForSelector('.modal:has-text("Sent 1 exercise")');
// pull profile
await p.keyboard.press('Escape'); await p.goto(base + '/#/account'); await p.click('text=Sync profile from Reprise'); await p.waitForSelector('text=Imported');
await p.waitForTimeout(400);
console.log('goal after sync:', await p.inputValue('form.form select >> nth=0'));
// mobile
const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true }); const mp = await m.newPage();
mp.on('pageerror', (e) => errs.push('M PAGEERR ' + e.message));
await mp.goto(base + '/#/'); await mp.waitForSelector('.hero .rig'); await mp.waitForTimeout(800); await mp.screenshot({ path: out + '/m-home.png' });
await mp.goto(base + '/#/exercise/romanian-deadlift'); await mp.waitForSelector('.stage-main .rig'); await mp.waitForTimeout(1500); await mp.screenshot({ path: out + '/m-ex.png' });
const ov = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); console.log('mobile horizontal overflow px:', ov);
console.log('errors:', errs.length ? errs : 'none'); await b.close();
