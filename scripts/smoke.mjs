// Opens every route at phone and laptop width and fails on console errors, page errors,
// failed requests, broken images or sideways scrolling.
// Usage: start the app (npm start), then: BASE_URL=http://localhost:3000 npm run smoke
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const ROUTES = ['/', '/discover', '/restaurant/ginger-street-co', '/group', '/cart', '/checkout', '/track', '/orders', '/help',
  '/price-check', '/insights', '/validate', '/pilot', '/assistant', '/profile', '/dineout', '/occasions', '/campus-pass',
  '/photo-credits', '/support', '/executive', '/snap', '/map', '/wrapped', '/tiffin', '/charts', '/gate-run', '/mart', '/aura', '/aura?tab=duels', '/aura?tab=flag', '/aura?tab=explorer', '/aura?tab=goals', '/shabaash', '/tiffin/maa-ka-tiffin', '/kitchen', '/no-such-page'];
const SIZES = [['phone', { width: 390, height: 844 }], ['laptop', { width: 1280, height: 800 }]];

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const problems = [];
const BANNED = /\b(prototype|demo|mvp|mock(?:s|ed|up)?|sandbox)\b/i;
const ORIGIN = new URL(BASE).origin;

for (const [label, viewport] of SIZES) {
  for (const route of ROUTES) {
    const page = await browser.newPage({ viewport });
    const where = `${label} ${route}`;
    page.on('pageerror', (e) => problems.push(`${where}: page error: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`${where}: console: ${m.text()}`); });
    page.on('response', (r) => {
      if (r.status() >= 400) problems.push(`${where}: HTTP ${r.status()} ${r.url()}`);
      // A missing file can come back as the app's HTML page with status 200, so check the type too.
      if (new URL(r.url()).pathname.startsWith('/images/') && !(r.headers()['content-type'] ?? '').startsWith('image/')) problems.push(`${where}: not an image ${r.url()}`);
    });
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (u.protocol.startsWith('http') && u.origin !== ORIGIN) problems.push(`${where}: request leaves the site: ${r.url()}`);
    });
    page.on('requestfailed', (r) => problems.push(`${where}: request failed ${r.url()}`));
    try {
      await page.goto(BASE + route, { waitUntil: 'networkidle' });
      // Scroll down in steps so lazy images load.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += viewport.height / 2) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(60); }
      await page.waitForTimeout(500);
      const broken = await page.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src));
      for (const src of broken) problems.push(`${where}: broken image ${src}`);
      const text = await page.evaluate(() => `${document.title}\n${document.body.innerText}`);
      const hit = text.match(BANNED);
      if (hit) problems.push(`${where}: banned word "${hit[0]}" on the page`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 0) problems.push(`${where}: page scrolls sideways by ${overflow}px`);
      if (route !== '/no-such-page' && (await page.locator('main h1').count()) === 0) problems.push(`${where}: no main heading`);
    } catch (e) {
      problems.push(`${where}: ${e.message}`);
    }
    await page.close();
  }
}
await browser.close();

if (problems.length) {
  console.error([...new Set(problems)].join('\n'));
  console.error(`smoke: ${new Set(problems).size} problem(s)`);
  process.exit(1);
}
console.log(`smoke: ${ROUTES.length} routes x ${SIZES.length} sizes OK`);
