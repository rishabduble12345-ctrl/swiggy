# Audit: existing repository (branch `campus-go-demo`)

Audited on 2026-12-10, before any code changes.

## 1. Structure and dependencies

| File | What it is | Notes |
|---|---|---|
| `index.html` (27 KB) | The whole front end: one HTML file with inline CSS and JS | Sample restaurants, products and dine-out data hard-coded. Routes are hash-based (`#food`, `#instamart`, `#dineout`, `#builders`). |
| `server.js` (3.5 KB) | Node `http` server | Routes: `/` (serves index.html), `/health`, `/auth/callback`. |
| `package.json` | `"start": "node server.js"`, Node >= 18 | **No dependencies.** No build step, no test script. |
| `README.md` | Short description | Described the earlier single-file version. Out of date. |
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

---

# Rebuild (2026-12-10)

## What changed
- Front end: single HTML file replaced by a Vite + React + TypeScript app in `src/`, with 13 real routes.
- Server: `server.js` replaced by `server/index.ts` (Express). Keeps `/health` and `/auth/callback`.
- Build: `npm run build` produces `dist/`, which the server serves.
- Tests: Vitest unit tests for discount, arrival window, auto-credit, ranking, pilot projections, cut-off formatting.
- Deployment: `render.yaml` added. Existing Render service must match it (build `npm ci && npm run build`, start `npm start`, health check `/health`).
- Swiggy MCP: adapter in `server/mcp.ts`. No tool names are mapped yet, so every call uses the campus dataset.

## Removed
- `index.html` (single-file demo, ~27 KB). Still in git history at commit `0b4e945`.
- `server.js` (old callback-only server). Replaced by `server/index.ts`, which keeps the same callback behaviour.
- The old `package.json` with no dependencies. Replaced with the project's dependency list.

## Kept
- Git history, the `campus-go-demo` branch, the Render service, `TODO.md` (updated), `.gitignore`.
- Callback logic from the previous `server.js`.
- Sample restaurant, menu and dine-out data (renamed and expanded in `src/data/campus.ts`).

## Not done in this pass (and why)
- `frontend-design` skill: not in this session's skill list. The design follows the spec directly (warm off-white, orange accent, Indian digit grouping, mobile-first).
- Food photographs: Wikimedia Commons was rate-limited. Emoji tiles are still used.
- Live Swiggy data, Swiggy login, Swiggy payment: need access from Swiggy.
- Model-backed assistant: needs `AI_API_KEY`. The rule-based planner runs without it.
- Shared group state across server restarts: needs a database.

## Known limits
- Groups are in memory and expire after 24 hours.
- Cart, orders, wallet and survey are per browser (localStorage).
- Payment and delivery outcomes are simulated.
- Restaurants, prices, ratings and campus names are fictional and labelled illustrative.

---

# Step 0: image bug (audit and fix, 2026-12-10)

## Root cause

Images never appeared because the app had **no image files at all**, and no code path could load one.

- `public/` did not exist, so Vite had nothing to copy into `dist/`.
- No `<img>` tag, CSS `background-image`, or image URL existed in `src/`, `server/` or `index.html`.
- Every restaurant and dish was drawn as an **emoji on a CSS gradient** (`emoji` field in `src/data/campus.ts`, rendered in `RestaurantCard.tsx` and `Restaurant.tsx`). Emoji are text, not pictures, so the result looked like a placeholder everywhere.
- Earlier attempts to download food photos from Wikimedia were blocked (403, then rate limits) and were never saved to the repo.
- The server was not at fault: `server/index.ts` serves `dist/` correctly (`express.static`, SPA fallback). Verified below.

## What was fixed

| Change | Where |
|---|---|
| One SVG illustration per restaurant (7) and per dish (16), 800x500, local, deterministic, shows the restaurant or dish name on a colour card with a cuisine motif (pizza, burger, dosa, bowl, cup, skewer, plate). | `scripts/generate-illustrations.ts` writes `public/images/restaurants/*.svg` and `public/images/dishes/*.svg` (23 files). |
| Image component: local `src`, `width`/`height` set (no layout shift), `loading="lazy"` (eager for hero), `decoding="async"`, colour gradient shown as the placeholder while the image fades in, text fallback if a file fails. | `src/components/FoodImage.tsx` |
| All image URLs built in one place. | `src/data/images.ts` (`imageUrl(kind, id)`) |
| Emoji tiles replaced on the restaurant card, the restaurant hero and every dish row. | `RestaurantCard.tsx`, `pages/Restaurant.tsx` |
| **Asset check** fails the build if a catalogue entity has no image, a literal `/images/...` path in source is missing, an SVG is invalid or empty, or any image is loaded from another site. It runs on `public/` before Vite and again on `dist/` after it, so the deployed bundle is verified. | `scripts/check-assets.ts` |
| Build chain: `images` -> `check-assets` -> `vite build` -> `check-assets --dist`. | `package.json` |
| Data reads go through one module, so no page imports the raw dataset. | `src/data/repository.ts` |
| MCP adapter removed (no external API or MCP code), along with the "Live via Swiggy MCP" badge, `/api/source`, `/api/mcp/status`, and the `SWIGGY_MCP_URL` setting in `render.yaml`, `.env.example`, `README.md` and `TODO.md`. | `server/mcp.ts` deleted; `server/index.ts`, `server/assistant.ts`, `Layout.tsx`, configs and docs |

## How it was verified

- `npm run check-assets`: 23 references OK in `public/`. `--dist`: 23 OK in `dist/`.
- Negative test: deleting `public/images/restaurants/crust-co.svg` made the check exit 1 with `restaurant crust-co: missing ...`. Restored, it exits 0.
- Server: `/images/restaurants/masala-lane.svg` and `/images/dishes/d-veg-biryani.svg` return 200 `image/svg+xml`; `/api/restaurants` returns 200 from the data layer; `/health` returns 200.
- Browser (Chromium, 390 px and 1280 px): `/discover`, `/restaurant/masala-lane`, `/restaurant/chai-corner` each show their images, with 0 broken images after scrolling (lazy images load on scroll), 0 horizontal overflow and 0 console errors.
- `npm run typecheck` exit 0. `npm test` 17 of 17 pass. `npm run build` exit 0.

## Not done in this step (listed so nothing is hidden)

- Images are illustrations, not food photos. Photos need either a local folder of user images (`public/images/` takes precedence over the generator) or `IMAGE_API_KEY` (not yet added; the generator would then fill gaps at build time). Neither is in place.
- Campus banners, category tiles and the Campus Pass visuals do not exist yet. They come with the pages that use them, and each will be covered by `check-assets`.
- Only 7 restaurants and 16 dishes exist, so the 60+ restaurant target is not met yet.

## Keep / replace / remove (existing features)

| Feature | Decision | Reason |
|---|---|---|
| Wordmark "Swiggy Campus" (text, #FC8019) | Keep | Matches the brief; text wordmark only, no logo |
| Restaurant cards, restaurant page, dish rows | Keep, with images now | Structure works; visuals were the problem |
| Emoji tiles | Replace (done) | Not images |
| Home, Discover (filters, veg, sort, supply health) | Keep; extend in later steps | Works; needs pagination, filters, search, 60+ restaurants |
| Group orders (`server/groups.ts`, `pages/Group.tsx`) | Keep | Lead feature; in-memory store moves to persistence later |
| Cart, checkout, arrival window, auto-credit | Keep | Covered by unit tests |
| Track page, Help | Keep | Works; refund tracker and one-step help come later |
| Price check, Insights, Validate, Pilot | Keep | Content and sliders work; will be reviewed against the brief |
| Assistant (rule-based planner, optional model) | Keep; move reads to data layer (done) | Needs typed tool schemas and confirmations |
| Campus Gate / campus dataset labels | Keep | Fictional and labelled |
| `/auth/callback` and OAuth env vars | Keep | Only runs if credentials are set; no MCP dependency |
| `server/mcp.ts`, "Live via Swiggy MCP" badge, `/api/mcp/status` | Remove (done) | Brief says no external API or MCP |
| `SWIGGY_MCP_URL` (render.yaml, .env, docs) | Remove (done) | Same |
