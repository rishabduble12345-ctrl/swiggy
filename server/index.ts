import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { createGroup, getGroup, joinGroup, setItem, groupTotals } from './groups';
import { listRestaurants, listDishes, getRestaurant } from '../src/data/repository';
import { runAssistant, type OrderCtx } from './assistant';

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

// ---- Assistant ----
app.post('/api/assistant', async (req, res) => {
  const message = String(req.body?.message ?? '').trim().slice(0, 500);
  if (!message) return res.status(400).json({ error: 'Type a question first.' });
  const orders: OrderCtx[] = Array.isArray(req.body?.orders)
    ? req.body.orders.slice(0, 20).map((o: any) => ({
        id: String(o.id), placedAt: Number(o.placedAt), etaMinutes: Number(o.etaMinutes), windowMinutes: Number(o.windowMinutes),
        total: Number(o.total), arrivedAt: o.arrivedAt == null ? null : Number(o.arrivedAt), creditFiled: Boolean(o.creditFiled),
      }))
    : [];
  try {
    const result = await runAssistant(message, { orders });
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: 'The assistant could not finish this request. Try again.' });
  }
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
