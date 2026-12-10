# Swiggy Campus

Hostel group ordering with a guaranteed arrival window, built for Swiggy's Food for Thought 2.0 case competition.

Swiggy Campus covers three things in one app: Food Delivery, Instamart and Dine Out. Its lead idea is a reliable group order for hostels, with a fixed cut-off, a guaranteed arrival window, and an automatic credit if the window is missed. Every feature traces to a pain point in the student insights report (Dec 5, 2026). The report's evidence is a hypothesis to validate, and the app says so.

## Pages

| Route | What it does |
|---|---|
| `/` | Home: campus header, "Cook or order?" nudge, group order card, Campus Picks |
| `/discover` | Search, veg filter, Top rated / Fastest / Lowest price, "Why this rank", supply health |
| `/restaurant/:id` | Menu with veg filter, add to cart, delivery-window promise |
| `/group`, `/group/:id` | Hostel group order: create, invite link, cut-off countdown, savings meter, live members |
| `/checkout` | Every discount shown, delivery threshold, arrival window as a commitment |
| `/track`, `/track/:orderId` | Live timeline; automatic credit when the window is missed |
| `/help` | Support hub: each issue resolves in one confirmed step |
| `/price-check` | Eight dishes against three anonymised rivals (campus sample data) |
| `/insights` | Ten insights, ranked pain points with evidence strength, open questions |
| `/validate` | On-campus survey, charted live |
| `/pilot` | Pilot dashboard with assumption sliders; all figures are projections |
| `/assistant` | Agent chat with tool trace and confirm-before-acting |
| `/profile` | Campus address, wallet credits, loyalty tier, order history |

## Architecture

- **Front end:** Vite, React, TypeScript, React Router, Tailwind CSS, Zustand (persisted to localStorage), Recharts, Framer Motion.
- **Server:** Express in `server/`. Serves the built app, `/api/*` routes, and `/health`.
- **Shared logic:** `src/lib/logic.ts` (group discount, arrival window, auto-credit, ranking, pilot projections). Covered by unit tests.
- **Swiggy MCP:** `server/mcp.ts` is the only place that talks to the Swiggy MCP server. It reads the server's tool list at startup and falls back to the bundled campus dataset until a tool is mapped.
- **Assistant:** `server/assistant.ts`. With `AI_API_KEY` set, it runs a Claude tool-use loop. Without it, a deterministic rule-based planner runs the same tools. Tools that change state return proposals, and the browser applies them only after the user confirms.

## Run locally

Requires Node 18 or newer (22 recommended).

```bash
npm ci
npm run dev        # front end on http://localhost:5173 (proxies /api to :3000)
```

In a second terminal, run the server:

```bash
npm run build
npm start          # http://localhost:3000
```

## Test

```bash
npm test           # unit tests: discount, arrival window, auto-credit, ranking, pilot projections
npm run typecheck
```

## Environment variables

Copy `.env.example` to `.env` for local use. Never commit real values.

| Variable | Purpose |
|---|---|
| `PORT` | Server port (Render sets this) |
| `REDIRECT_URI` | Must match the callback registered with Builder Club |
| `SWIGGY_CLIENT_ID`, `SWIGGY_CLIENT_SECRET`, `SWIGGY_TOKEN_URL` | OAuth credentials, given by Swiggy after approval |
| `SWIGGY_MCP_URL` | Swiggy MCP server URL, given after approval |
| `AI_API_KEY` | Enables the model-backed assistant. Optional. |
| `AI_MODEL` | Model ID for the assistant (default `claude-sonnet-5-5`) |

## Deploy (Render)

`render.yaml` defines one web service: build with `npm ci && npm run build`, start with `npm start`, health check at `/health`.

1. In Render, create the service from this repo (or apply the Blueprint).
2. Set the secret variables in the dashboard.
3. Deploy. The public URL is the one you register with Builder Club, with `/auth/callback` added.

## Limits to know about

- **Group orders live in server memory.** They survive page reloads and other devices, but are cleared when the server restarts (and groups expire after 24 hours). A database is the next step.
- **Carts, orders, wallet and survey responses live in each browser** (localStorage). The survey is per device, not a shared sample.
- **Payments and delivery are simulated.** The track page has controls to simulate an on-time or late delivery until live courier tracking is connected.
- **Swiggy MCP is not connected yet.** The app shows "Campus dataset" until a tool is mapped in `server/mcp.ts`. Nothing is guessed.
- **Restaurants, prices, ratings and campus names are fictional.** The footer says so.
- **Public sharing of the prototype and video needs Swiggy's approval** under the challenge rules.

## Repository layout

```
src/            front end (pages, components, store, logic, data)
server/         Express server, MCP adapter, assistant, group store
docs/           AUDIT.md, walkthrough-script.md
render.yaml     Render Blueprint
```
