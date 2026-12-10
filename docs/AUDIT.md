# Audit: existing repository (branch `campus-go-demo`)

Audited on 2026-12-10, before any code changes.

## 1. Structure and dependencies

| File | What it is | Notes |
|---|---|---|
| `index.html` (27 KB) | The whole front end: one HTML file with inline CSS and JS | Sample restaurants, products and dine-out data hard-coded. Routes are hash-based (`#food`, `#instamart`, `#dineout`, `#builders`). |
| `server.js` (3.5 KB) | Node `http` server | Routes: `/` (serves index.html), `/health`, `/auth/callback`. |
| `package.json` | `"start": "node server.js"`, Node >= 18 | **No dependencies.** No build step, no test script. |
| `README.md` | Short description | Describes the demo. Out of date. |
| `TODO.md` | Checklist from our earlier session | Still accurate. |
| `.gitignore` | `node_modules/`, `.env` | Fine. |

Not present: `src/`, `/server` folder, React/Vite/Tailwind, routing library, state store, tests, `docs/` (created by this audit), `render.yaml`, `Dockerfile`.

## 2. Routes and components

- Server routes: 3 (see above). No API routes (`/api/*`).
- Front-end "routes": 4 hash views, rendered by one `render()` function. No components; markup is built with template strings.
- Auth: `/auth/callback` reads `code` and, only if `SWIGGY_CLIENT_ID`, `SWIGGY_CLIENT_SECRET`, `SWIGGY_TOKEN_URL` and `REDIRECT_URI` are set, POSTs to the token URL. It discards the token. There is no session storage and no "Connect Swiggy" flow.

## 3. Swiggy MCP integration

- **None in code.** No MCP client, no tool names, no adapter. `SWIGGY_MCP_URL` is not referenced anywhere.
- The only Swiggy-related variables are the three OAuth variables above, which are unset in the code's defaults.
- **Cannot be tested.** We have no MCP URL and no credentials. Access is pending Swiggy's review (Builder Club). The earlier `mcp.swiggy.com` reference is the public Builder Club page, not a confirmed MCP endpoint.

## 4. Deployment

- Render web service `swiggy campus go` (`srv-dc86mqe7bikc738kjcgg`), URL `https://swiggy-campus-go.onrender.com`.
- Build `npm install`, start `node server.js`, plan `free`, region `oregon`, 1 instance.
- Auto-deploy on commit to `campus-go-demo`. Last deploy shows "Deploy succeeded | Live" (env update at 12:39 AM, 2026-12-03).
- **Health check path is empty**, so Render does not check `/health`. Fix: set it to `/health`.
- **Not in the repo.** Configured through the dashboard, so it isn't reproducible. Fix: add `render.yaml`.
- Env vars set by hand in the dashboard: `REDIRECT_URI` (confirmed by you). The three Swiggy OAuth variables are not set, which is expected.
- Git: `campus-go-demo` is the only branch on the remote and the repo's default branch.

## 5. What works, what is broken, what is reusable

**Works**
- The live URL serves the app at `/`.
- `/health` and `/auth/callback` respond. Verified locally. Verified live on Render by you in the browser (Render logs show "Campus Go listening on port 10000").
- Cart, menus, Instamart filter, dine-out slot booking, and the rule-based chat all run in the browser (verified on the local copy).

**Broken or incomplete**
- Health check path not set on Render (see above).
- `README.md` describes an old version.
- No tests, no lint, no build step.
- Restaurant and product images are emoji tiles. Photo download from Wikimedia is rate-limited.
- No persistence: cart and bookings are lost on reload.

**Reusable**
- `server.js` callback logic and the Render service (keep the service; only change its config).
- The sample data in `index.html` (restaurants, products, dine-out venues) as the bundled campus dataset, after renaming.
- The chat intent rules (as the planner fallback).

**Should be replaced**
- The single-file front end (move to a React/Vite project so the spec's pages can be real routes).
- The hash routing, with real pages.
- Hard-coded state (move to Zustand with localStorage).

## 6. Spec conflicts that need a decision before the rebuild

1. **Branding.** The spec asks for a "real Swiggy-branded product" with a Swiggy wordmark in #FC8019 and Swiggy's look. I can't publish a public site that uses Swiggy's branding this way. The challenge rules also restrict public sharing of prototypes without Swiggy's approval. The current build uses its own name and palette and says it is not affiliated with Swiggy. I recommend keeping that approach.
2. **The insights report (Dec 5, 2026) is not in the repo or the conversation.** The spec quotes parts of it (for example "two student interviews", "10 insights", open questions) but the full text and the 10 insights are not included. The `/insights` and `/validate` pages need that content.
3. **The `frontend-design` skill** named in the spec is not in this session's skill list. I'll apply the design requirements directly.
4. **The AI key** (`AI_API_KEY`) does not exist yet. The rule-based planner runs without it, per the spec.
5. **The MCP URL and credentials** are not available. The adapter can be built with fallback only; it cannot be tested against Swiggy until access is granted.
