# Feature analysis (Step 1)

Date: 2026-12-10. Scope: which features of the Swiggy apps to copy, stub or skip for the Campus build.
Pain points come from the student insights report (Dec 5, 2026). They are a hypothesis to validate, not proof of demand.

## Decision rules
- **Build now:** works end to end in the app, on the bundled campus dataset, with no external API.
- **Stub:** the screen and interaction exist, but the backend step is labelled "next step" in the UI. No fake data is presented as live.
- **Skip:** out of scope for a campus pilot, or needs data or partnerships we do not have.
- No external API, MCP server or third-party data. No Swiggy logo or photos. Restaurants and dishes are fictional.

## Feature matrix

| Swiggy feature | Decision | What we build / next step | Pain point it answers |
|---|---|---|---|
| Food delivery: browse, search, filter, sort | **Build now** | `/discover`: 71 fictional restaurants, cuisine, veg, 4.0+, cost, time and offer filters; four sorts; search with suggestions; "Load more"; state kept in the URL | 4. Ranking favours partners; choice overload |
| Restaurant menu with veg markers, bestseller tags | **Build now** | `/restaurant/:id` (next step in the build) | 4. Choice overload |
| Group ordering ("Order together") | **Build now** | `/group/:id`: create, invite, cut-off countdown, per-person split, savings meter (already built, to be extended) | 1. Late or unreliable batch delivery |
| Swiggy One membership | **Stub** | `/campus-pass`: free delivery on pilot campuses, shown as a pass card. No payments. Next step: real membership rules | 5. Subscription thresholds feel like a trap |
| Real-time order tracking and ETA | **Stub** | `/track/:id`: timeline and arrival window from our own timestamps. Next step: a live courier feed (not available) | 1. Late delivery; no visibility |
| Voice search | **Build now** | Browser speech recognition on search (en-IN), typed fallback with a message when unsupported | Accessibility; faster search |
| Multilingual voice ordering (11 languages) | **Stub** | English and Hindi replies in the assistant. Other languages are a next step | Not in the insights report; deferred |
| AI-assistant ordering | **Build now** | `/assistant`: tool calls over the campus data. Cart and order changes need a Confirm step. Rule-based planner works with no key; optional model if `AI_API_KEY` is set | 3. Slow, repetitive support |
| Dineout: table booking, pre-book deals | **Stub** | `/dineout`: fictional cafés, booking stored locally, fee waiver shown. No real venue inventory | Not in the report; campus pilot option |
| "Food on Train" | **Skip** | Needs rail and PNR data we do not have | Not relevant to campus |
| Instamart (groceries) | **Skip** | Out of scope for the food case. Sample products stay in the data layer only | Not relevant |
| Campus Streaks (existing campus feature) | **Build now, differentiated** | `/campus-pass`: streak badges for "cook or order" choices, which the report says students value. Not a copy of Streaks | "Cook or order?" nudge |
| Refund and help flow | **Build now** | `/help`: one step, confirm, honest time. Refund status per order | 3. Slow support; unpaid refunds |
| Price comparison (not a Swiggy feature) | **Build now** | `/price-check`: 8 dishes vs three fictional rivals, labelled illustrative | 2. Prices look higher than rivals |

## Pain points to features

| # | Pain point (insights report) | Feature(s) | Status |
|---|---|---|---|
| 1 | Late or unreliable batch delivery | Hostel group order, 8:30 pm default cut-off, guaranteed arrival window, auto credit | Partly built; window and credit built; full flow next |
| 2 | Prices look higher than rivals | Campus Price Check, savings breakdown at checkout, amount to next discount | Price check built; checkout breakdown next |
| 3 | Slow support, unpaid refunds | One-step help hub, auto credits, refund status per order | Help built; refund status next |
| 4 | Ranking favours partners, choice overload | Top rated default, "why this rank", Campus Picks, filters | **Done for browse** (filters, sort, rank note) |
| 5 | Thresholds and small offers feel like a trap | Show thresholds before checkout; tie offers to group size | Next step (checkout) |
| 6 | Few good restaurants near campus | Campus supply health indicator | **Done** (Discover header) |
| + | "Cook or order?" nudge for late nights and exam weeks | Home nudge, Campus Pass streaks | Next step |

## Decision log
1. **Fictional data only.** Names, ratings, prices and delivery times are invented and labelled illustrative. Reason: the brief forbids copying real brands and photos, and no data licence exists.
2. **No external API or MCP.** All data is read through `src/data/repository.ts`, so a live source can be added later without touching pages. Reason: brief, and no approved access.
3. **Browse filters live in the URL.** A shared link or reload shows the same results. Reason: the brief asks for shareable results and the report asks for less choice overload.
4. **Restaurants with no veg options are not forced into a veg filter.** Veg filter shows only restaurants with veg options. Reason: keeps "veg" meaningful.
5. **Voice search is best effort.** If the browser has no speech recognition, the page says so and the typed search still works. Reason: no server audio, and no key needed.
6. **Load more instead of infinite scroll.** Reason: keyboard and screen-reader users keep control, and the count stays visible.
7. **Images are local SVG illustrations** (see `docs/AUDIT.md`). Photos come later, if a local folder or `IMAGE_API_KEY` is provided.
8. **Campus Streaks is not copied.** The Campus Pass streak focuses on cook-or-order choices, which is the report's finding, not generic order counts.

## Not in this step
- The seven pages and the assistant tools listed in the brief are later steps.
- Four campuses (the brief's target) are not in the data yet. Only Lakeview Campus exists.
