// Renders the PWA icons from the brand mark. Usage: PW_PATH=<global playwright> node dev/make-icons.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_PATH || 'playwright');
const mark = (s, x, y) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M22 10c9 5 9 13 2 20s-7 14 2 24M42 10c-9 5-9 13-2 20s7 14-2 24" fill="none" stroke="#ff5a2e" stroke-width="5.5" stroke-linecap="round"/><circle cx="32" cy="32" r="4" fill="#f5b942"/></g>`;
const svg = (size, { maskable = false } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<defs><radialGradient id="g" cx=".8" cy=".1" r="1"><stop offset="0" stop-color="#2a1510"/><stop offset=".6" stop-color="#0a0c0f"/></radialGradient></defs>
<rect width="${size}" height="${size}" ${maskable ? '' : `rx="${size * 0.22}"`} fill="url(#g)"/>
${mark((size * (maskable ? 0.5 : 0.66)) / 64, (size - (size * (maskable ? 0.5 : 0.66))) / 2, (size - (size * (maskable ? 0.5 : 0.66))) / 2)}</svg>`;
const jobs = [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true], ['apple-touch-icon.png', 180, true]];
const b = await chromium.launch();
for (const [name, size, maskable] of jobs) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<body style="margin:0;background:transparent">${svg(size, { maskable })}</body>`);
  await p.screenshot({ path: `public/icons/${name}`, omitBackground: true });
  await p.close();
}
await b.close(); console.log('icons written');
