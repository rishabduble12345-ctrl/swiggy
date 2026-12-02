// Campus Go backend (Step 1): serves the app, a health check, and the OAuth callback.
// No npm dependencies. Requires Node 18+ (global fetch).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const CONFIG = {
  clientId: process.env.SWIGGY_CLIENT_ID || '',
  clientSecret: process.env.SWIGGY_CLIENT_SECRET || '',
  tokenUrl: process.env.SWIGGY_TOKEN_URL || '',          // provided by Swiggy after approval
  redirectUri: process.env.REDIRECT_URI || '',           // must match the URI registered in the form
};

const send = (res, status, body, type = 'text/plain; charset=utf-8') => {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
};

const page = (title, text) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><body style="font-family:system-ui;max-width:560px;margin:40px auto;padding:0 16px;line-height:1.5">
<h1>${title}</h1><p>${text}</p><p><a href="/">Back to Campus Go</a></p></body>`;

async function handleCallback(url, res) {
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  if (error) return send(res, 400, page('Sign-in cancelled', `Swiggy returned: ${error}`), 'text/html; charset=utf-8');
  if (!code) return send(res, 400, page('Missing code', 'No authorization code was received.'), 'text/html; charset=utf-8');
  if (!CONFIG.tokenUrl || !CONFIG.clientId || !CONFIG.clientSecret || !CONFIG.redirectUri) {
    return send(res, 503, page('Not configured yet', 'Swiggy credentials are not set on this server. Add SWIGGY_CLIENT_ID, SWIGGY_CLIENT_SECRET, SWIGGY_TOKEN_URL and REDIRECT_URI.'), 'text/html; charset=utf-8');
  }
  try {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: CONFIG.redirectUri,
      client_id: CONFIG.clientId,
      client_secret: CONFIG.clientSecret,
    });
    const r = await fetch(CONFIG.tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
    if (!r.ok) return send(res, 502, page('Token exchange failed', `Token endpoint returned HTTP ${r.status}.`), 'text/html; charset=utf-8');
    // Tokens are not stored or shown here yet. Session storage comes in Step 8.
    await r.json();
    return send(res, 200, page('Connected', 'Swiggy sign-in succeeded. The session will be stored in a later step.'), 'text/html; charset=utf-8');
  } catch (err) {
    console.error('token exchange error', err);
    return send(res, 502, page('Token exchange error', 'Could not reach the token endpoint.'), 'text/html; charset=utf-8');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');

  if (url.pathname === '/health') return send(res, 200, 'ok');
  if (url.pathname === '/auth/callback') return handleCallback(url, res);

  if (url.pathname === '/' || url.pathname === '/index.html') {
    try {
      const html = fs.readFileSync(path.join(__dirname, 'index.html'));
      return send(res, 200, html, 'text/html; charset=utf-8');
    } catch {
      return send(res, 500, 'index.html missing');
    }
  }
  return send(res, 404, 'Not found');
});

server.listen(PORT, () => console.log(`Campus Go listening on port ${PORT}`));
