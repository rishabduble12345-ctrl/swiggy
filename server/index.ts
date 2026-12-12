import * as kitchens from './kitchens';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { createGroup, getGroup, joinGroup, setItem, groupTotals } from './groups';
import { listRestaurants, listDishes, getRestaurant } from '../src/data/repository';
import { runAgent } from '../src/lib/agent/loop';
import { sanitizeContext } from '../src/lib/agent/context';
import { modelFromEnv } from './agent/model';
import * as support from './support';
import * as saath from './saath';
import * as duels from './duels';
import * as picks from './picks';
import * as dishvotes from './dishvotes';
import * as runs from './runs';
import * as drops from './drops';
import { parseDataUrl, readFoodPhoto, MAX_IMAGE_CHARS } from './vision';
import { randomBytes } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const CONFIG = {
  clientId: process.env.SWIGGY_CLIENT_ID || '',
  clientSecret: process.env.SWIGGY_CLIENT_SECRET || '',
  tokenUrl: process.env.SWIGGY_TOKEN_URL || '',
  redirectUri: process.env.REDIRECT_URI || '',
};

const app = express();
app.disable('x-powered-by');
// ---- Snap & Eat: read a food photo (model key stays on the server; photo is not stored) ----
let snapWindow: number[] = [];
app.post('/api/snap', express.json({ limit: `${Math.ceil(MAX_IMAGE_CHARS * 1.1)}b` }), async (req, res) => {
  const now = Date.now();
  snapWindow = snapWindow.filter((t) => now - t < 60_000);
  if (snapWindow.length >= 30) return res.status(429).json({ error: 'Lots of photos right now. Try again in a minute.' });
  snapWindow.push(now);
  const image = parseDataUrl(req.body?.image);
  if (!image) return res.status(400).json({ error: 'Use a JPEG, PNG or WebP photo under about 450 KB.' });
  try { res.json(await readFoodPhoto(image)); }
  catch { res.json({ terms: [], fallback: true }); }
});

app.use(express.json({ limit: '32kb' }));

const page = (title: string, text: string) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><body style="font-family:system-ui;max-width:560px;margin:40px auto;padding:0 16px;line-height:1.5">
<h1>${title}</h1><p>${text}</p><p><a href="/">Back to Swiggy Campus</a></p></body>`;

// ---- Health and OAuth callback (Render health check uses /health) ----
app.get('/health', (_req, res) => res.type('text/plain').send('ok'));

app.get('/auth/callback', async (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const error = typeof req.query.error === 'string' ? req.query.error : '';
  res.type('html');
  if (error) return res.status(400).send(page('Sign-in cancelled', `Swiggy returned: ${error}`));
  if (!code) return res.status(400).send(page('Missing code', 'No authorization code was received.'));
  if (!CONFIG.tokenUrl || !CONFIG.clientId || !CONFIG.clientSecret || !CONFIG.redirectUri) {
    return res.status(503).send(page('Not configured yet', 'Swiggy credentials are not set on this server.'));
  }
  try {
    const r = await fetch(CONFIG.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: CONFIG.redirectUri, client_id: CONFIG.clientId, client_secret: CONFIG.clientSecret }),
    });
    if (!r.ok) return res.status(502).send(page('Token exchange failed', `Token endpoint returned HTTP ${r.status}.`));
    await r.json(); // tokens are not stored yet; session storage is the next step
    return res.send(page('Connected', 'Swiggy sign-in succeeded.'));
  } catch {
    return res.status(502).send(page('Token exchange error', 'Could not reach the token endpoint.'));
  }
});

// ---- Catalogue (bundled campus dataset, read through src/data/repository.ts) ----
app.get('/api/restaurants', (_req, res) => res.json({ source: 'campus-dataset', data: listRestaurants() }));
app.get('/api/restaurants/:id/menu', (req, res) => {
  if (!getRestaurant(req.params.id)) return res.status(404).json({ error: 'Restaurant not found' });
  res.json(listDishes(req.params.id));
});

// ---- Shared group orders ----
const groupView = (g: NonNullable<ReturnType<typeof getGroup>>) => ({ ...g, totals: groupTotals(g) });

app.post('/api/groups', (req, res) => {
  try {
    const { host = '', restaurantId = '' } = req.body ?? {};
    const { group, memberId } = createGroup(String(host), String(restaurantId));
    res.status(201).json({ memberId, group: groupView(group) });
  } catch (e) { res.status(400).json({ error: (e as Error).message }); }
});

app.get('/api/groups/:id', (req, res) => {
  const g = getGroup(req.params.id);
  if (!g) return res.status(404).json({ error: 'Group not found or expired. Groups last 24 hours.' });
  res.json(groupView(g));
});

app.post('/api/groups/:id/join', (req, res) => {
  try {
    const { group, memberId } = joinGroup(req.params.id, String(req.body?.name ?? ''));
    res.json({ memberId, group: groupView(group) });
  } catch (e) { res.status(400).json({ error: (e as Error).message }); }
});

app.post('/api/groups/:id/items', (req, res) => {
  try {
    const { memberId = '', dishId = '', delta = 1 } = req.body ?? {};
    const g = setItem(req.params.id, String(memberId), String(dishId), Math.trunc(Number(delta)) || 0);
    res.json(groupView(g));
  } catch (e) { res.status(400).json({ error: (e as Error).message }); }
});

// ---- Hostel Drops (shared orders for one Gate Run) ----
const dropReply = (res: express.Response, id: string, memberId: unknown, code = 200) => res.status(code).json(drops.view(id, memberId));
app.post('/api/drops', (req, res) => {
  try { const { id, memberId } = drops.createDrop(req.body ?? {}); res.status(201).json({ memberId, drop: drops.view(id, memberId) }); } catch (e) { fail(res, e); }
});
app.get('/api/drops/:id', (req, res) => { try { dropReply(res, req.params.id, req.query.member); } catch (e) { fail(res, e, 404); } });
app.post('/api/drops/:id/join', (req, res) => {
  try { const { memberId } = drops.joinDrop(req.params.id, req.body?.nickname); res.json({ memberId, drop: drops.view(req.params.id, memberId) }); } catch (e) { fail(res, e); }
});
app.post('/api/drops/:id/items', (req, res) => {
  try { drops.setItem(req.params.id, req.body?.memberId, req.body?.dishId, req.body?.delta); dropReply(res, req.params.id, req.body?.memberId); } catch (e) { fail(res, e); }
});
app.post('/api/drops/:id/pay', (req, res) => { try { drops.pay(req.params.id, req.body?.memberId); dropReply(res, req.params.id, req.body?.memberId); } catch (e) { fail(res, e); } });
app.post('/api/drops/:id/collect', (req, res) => {
  try { drops.collect(req.params.id, req.body?.memberId, req.body?.code); dropReply(res, req.params.id, req.body?.memberId); } catch (e) { fail(res, e); }
});
app.post('/api/drops/:id/sim', (req, res) => { try { drops.sim(req.params.id, req.body?.memberId, req.body?.action); dropReply(res, req.params.id, req.body?.memberId); } catch (e) { fail(res, e); } });

// ---- Assistant ----
// The model key is read from the environment here and is never sent to the browser.
app.post('/api/assistant', async (req, res) => {
  const message = String(req.body?.message ?? '').trim().slice(0, 500);
  if (!message) return res.status(400).json({ error: 'Type a question first.' });
  const ctx = sanitizeContext(req.body?.context, Date.now());
  try {
    const result = await runAgent(message, ctx, { model: modelFromEnv() });
    res.json(result);
  } catch {
    res.status(500).json({ error: 'The assistant could not finish this request. Try again.' });
  }
});

// ---- Live support with a customer executive ----
// Executives sign in at /executive with SUPPORT_DESK_PIN. If it is not set, a one-off PIN is made at start and logged.
const DESK_PIN = process.env.SUPPORT_DESK_PIN || String(100000 + (randomBytes(4).readUInt32BE() % 900000));
if (!process.env.SUPPORT_DESK_PIN) console.log(`Support desk PIN (set SUPPORT_DESK_PIN to choose your own): ${DESK_PIN}`);

const fail = (res: express.Response, e: unknown, code = 400) => res.status(code).json({ error: (e as Error).message });
const studentToken = (req: express.Request) => String(req.header('x-support-token') ?? '');
const deskToken = (req: express.Request) => String(req.header('x-desk-token') ?? '');
const deskName = (req: express.Request) => support.deskSession(deskToken(req)).name;

app.get('/api/support/status', (_req, res) => res.json(support.status()));

app.post('/api/support/threads', (req, res) => {
  try {
    const t = support.createThread(req.body ?? {});
    res.status(201).json({ token: t.token, thread: support.studentView(t) });
  } catch (e) { fail(res, e); }
});
app.get('/api/support/threads/:id', (req, res) => {
  try { res.json({ thread: support.studentView(support.threadFor(req.params.id, studentToken(req))), ...support.status() }); }
  catch (e) { fail(res, e, 404); }
});
app.post('/api/support/threads/:id/messages', (req, res) => {
  try { res.json({ thread: support.studentView(support.studentSend(req.params.id, studentToken(req), req.body?.text)) }); }
  catch (e) { fail(res, e); }
});
app.post('/api/support/threads/:id/end', (req, res) => {
  try { res.json({ thread: support.studentView(support.studentEnd(req.params.id, studentToken(req), req.body?.rating)) }); }
  catch (e) { fail(res, e); }
});

app.post('/api/support/desk/login', (req, res) => {
  try {
    const token = support.deskLogin(req.body?.pin, req.body?.name, DESK_PIN);
    res.json({ token, name: support.deskSession(token).name });
  }
  catch (e) { fail(res, e, 401); }
});
app.get('/api/support/desk/threads', (req, res) => {
  try { deskName(req); res.json({ threads: support.deskList(), ...support.status() }); } catch (e) { fail(res, e, 401); }
});
app.post('/api/support/desk/threads/:id/claim', (req, res) => {
  try { const n = deskName(req); res.json({ thread: support.studentView(support.deskClaim(req.params.id, n)) }); } catch (e) { fail(res, e); }
});
app.post('/api/support/desk/threads/:id/reply', (req, res) => {
  try { const n = deskName(req); res.json({ thread: support.studentView(support.deskReply(req.params.id, n, req.body?.text)) }); } catch (e) { fail(res, e); }
});
app.post('/api/support/desk/threads/:id/resolve', (req, res) => {
  try { const n = deskName(req); res.json({ thread: support.studentView(support.deskResolve(req.params.id, n)) }); } catch (e) { fail(res, e); }
});
// ---- Kitchens that want to sell to students ----
app.post('/api/kitchens/applications', (req, res) => {
  kitchens.apply(req.body ?? {}, req.ip ?? 'x').then((a) => res.json({ id: a.id })).catch((e) => fail(res, e, /Too many/.test(e.message) ? 429 : e.code ? 503 : 400));
});
app.get('/api/kitchens/applications', (req, res) => {
  try { deskName(req); } catch (e) { return fail(res, e, 401); }
  kitchens.list().then((applications) => res.json({ applications })).catch(() => res.status(503).json({ error: 'The database is not reachable right now.' }));
});
app.post('/api/support/desk/logout', (req, res) => { support.deskLogout(deskToken(req)); res.json({ ok: true }); });

// ---- Saath Mein: anonymous "I'm ordering, want to club?" pings between students on one campus ----
let saathWindow: number[] = [];
app.post('/api/saath/signals', (req, res) => {
  const now = Date.now();
  saathWindow = saathWindow.filter((t) => now - t < 60_000);
  if (saathWindow.length >= 40) return res.status(429).json({ error: 'Lots of pings right now. Try again in a minute.' });
  saathWindow.push(now);
  try { res.status(201).json(saath.createSignal(req.body ?? {})); } catch (e) { res.status(400).json({ error: (e as Error).message }); }
});
// ---- Rare Take (daily question) ----
let pickWindow: number[] = [];
app.get('/api/picks/today', (req, res) => res.json({ result: picks.peek(req.query.device) }));
app.post('/api/picks/vote', (req, res) => {
  const now = Date.now();
  pickWindow = pickWindow.filter((t) => now - t < 60_000);
  if (pickWindow.length >= 600) return res.status(429).json({ error: 'Voting is very busy. Try again in a minute.' });
  pickWindow.push(now);
  try { res.json({ result: picks.vote(req.body?.device, req.body?.option) }); } catch (e) { fail(res, e); }
});

// ---- Junta Charts (dish votes) ----
let voteWindow: number[] = [];
app.get('/api/dishvotes', (req, res) => res.json(dishvotes.summary(req.query.device)));
app.post('/api/dishvotes', (req, res) => {
  const now = Date.now();
  voteWindow = voteWindow.filter((t) => now - t < 60_000);
  if (voteWindow.length >= 900) return res.status(429).json({ error: 'Voting is very busy. Try again in a minute.' });
  voteWindow.push(now);
  try { res.json({ counts: dishvotes.vote(req.body?.device, req.body?.dish, req.body?.value, req.body?.ordered) }); } catch (e) { fail(res, e); }
});

// ---- Gate Runs (batched rider trips) ----
let runWindow: number[] = [];
app.get('/api/runs', (req, res) => res.json({ counts: runs.counts(req.query.campus, req.query.slots) }));
app.post('/api/runs/join', (req, res) => {
  const now = Date.now();
  runWindow = runWindow.filter((t) => now - t < 60_000);
  if (runWindow.length >= 600) return res.status(429).json({ error: 'Gate Runs are very busy. Try again in a minute.' });
  runWindow.push(now);
  try { res.json({ count: runs.join(req.body?.device, req.body?.campus, req.body?.slot) }); } catch (e) { fail(res, e); }
});

// ---- Head-to-head challenges ----
let duelWindow: number[] = [];
const duelToken = (req: express.Request) => req.header('x-duel-token');
app.post('/api/duels', (req, res) => {
  const now = Date.now();
  duelWindow = duelWindow.filter((t) => now - t < 60_000);
  if (duelWindow.length >= 30) return res.status(429).json({ error: 'Lots of challenges right now. Try again in a minute.' });
  duelWindow.push(now);
  try { res.status(201).json(duels.createDuel(req.body ?? {})); } catch (e) { fail(res, e); }
});
app.get('/api/duels/:code/preview', (req, res) => { try { res.json({ duel: duels.preview(req.params.code) }); } catch (e) { fail(res, e, 404); } });
app.post('/api/duels/:code/join', (req, res) => { try { res.json(duels.joinDuel(req.params.code)); } catch (e) { fail(res, e); } });
app.get('/api/duels/:code', (req, res) => { try { res.json({ duel: duels.getDuel(req.params.code, duelToken(req)) }); } catch (e) { fail(res, e, 404); } });
app.post('/api/duels/:code/result', (req, res) => { try { res.json({ duel: duels.submitResult(req.params.code, duelToken(req), req.body?.value) }); } catch (e) { fail(res, e); } });
app.post('/api/duels/:code/confirm', (req, res) => { try { res.json({ duel: duels.respond(req.params.code, duelToken(req), 'confirm') }); } catch (e) { fail(res, e); } });
app.post('/api/duels/:code/dispute', (req, res) => { try { res.json({ duel: duels.respond(req.params.code, duelToken(req), 'dispute') }); } catch (e) { fail(res, e); } });
app.delete('/api/duels/:code', (req, res) => { try { res.json({ duel: duels.cancelDuel(req.params.code, duelToken(req)) }); } catch (e) { fail(res, e, 403); } });

app.get('/api/saath/signals', (req, res) => res.json({ signals: saath.listSignals(req.query.campusId, req.query.restaurantId) }));
app.post('/api/saath/signals/:id/join', (req, res) => {
  try { res.json(saath.joinSignal(req.params.id)); } catch (e) { res.status(400).json({ error: (e as Error).message }); }
});
app.delete('/api/saath/signals/:id', (req, res) => {
  try { saath.cancelSignal(req.params.id, req.header('x-member-id')); res.json({ ok: true }); } catch (e) { res.status(403).json({ error: (e as Error).message }); }
});

// ---- Static app and SPA fallback ----
const dist = path.join(ROOT, 'dist');
if (existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/auth') || req.path === '/health') return next();
    res.sendFile(path.join(dist, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => res.status(503).type('text/plain').send('Build missing. Run npm run build.'));
}

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

app.listen(PORT, () => {
  console.log(`Swiggy Campus listening on port ${PORT}`);
});
