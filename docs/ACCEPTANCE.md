# Acceptance checklist

Checked on 10 Dec 2026 against a local production build (`npm run build && npm start`). Each result comes from a command or browser run listed beside it. "Partial" means it works but falls short of the brief in the way described.

| # | Requirement | Result |
| --- | --- | --- |
| 1 | Every page shows images and check-assets passes | **Pass** |
| 2 | Browse: 60+ restaurants with working filters, sort and paging | **Pass** |
| 3 | Assistant completes 8+ tool tasks with confirmation, with and without `AI_API_KEY` | **Pass** (live model call not verified) |
| 4 | Group order, cut-off, savings and automatic credit survive a reload | **Pass, with a caveat** |
| 5 | Pilot recalculates when a slider moves | **Pass** |
| 6 | No banned words in the UI | **Pass** |
| 7 | No external API calls except the opt-in model call | **Pass, with one flag** |
| 8 | Type check, unit tests, build and route smoke test | **Pass** |

## 1. Images: pass

- `npm run build` runs check-assets: 1,012 image references OK in `dist/`. It fails the build on a missing, empty, invalid or hot-linked image.
- `npm run smoke` opens 20 routes at phone and laptop width: no broken images, and no `/images/` response that is not an image.
- Real photos: 26 of 50 planned photo types are bundled, and every one of the 429 dishes and 71 restaurants shows a real photo. Many dishes share the photo of their type (for example, all biryanis). Authors and licences are at `/photo-credits`. The drawn illustrations remain as the fallback.
- Every page that lists food shows pictures: Home, Discover, Restaurant, Dineout and Occasions, plus Cart, Checkout, Group (dish list), Orders (restaurant), Track (each item) and Profile (favourites). Checked at phone width with a filled cart, an order, favourites and a group: every picture loaded, no sideways scroll.
- Pages with no food on them (Help, Insights, Validate, Pilot, Price check, Campus Pass, Assistant) have no pictures by design, and an empty cart or orders list shows none.
- The 24 photo types not downloaded (such as juice, ice cream, brownie, samosa, steak) would only make some dishes match their photo more closely. Wikimedia throttled this environment to about one photo every 9 minutes. On a normal connection, `node scripts/fetch-photos.mjs` finishes them in a few minutes and resumes where it stopped.

## 2. Browse: pass

- Discover lists 71 restaurants for Lakeview (63 for Maple Hill).
- Veg filter: 71 to 59. Sort by price sets `sort=price` in the address bar and survives a reload.
- "Load more" reaches all 71 in 5 loads of 12.
- Unit tests for filters, sort, search suggestions and paging are in `src/lib/browse.test.ts`.

## 3. Assistant: pass

The assistant is named Zing. Results appear as restaurant and dish cards and a plain-language list of steps; the raw tool data sits behind a "Technical details" button. Run through the floating widget, 20 checks, no page errors. Every change waited for a Confirm press, and the cart was unchanged before it.

| Task | Tool |
| --- | --- |
| Find biryani | search restaurants |
| Show a menu | get menu |
| Add 2 dishes (cart 0 to 2 only after Confirm) | build cart |
| Apply a code that the cart does not qualify for (explained, not applied) | apply coupon |
| Apply FREEDELIVERY after Confirm | apply coupon |
| Book a café table after Confirm | book table |
| Where is my order | track order |
| Late order claim: wallet 0 to ₹50 after Confirm | file compensation claim |
| Price comparison | run price check |
| Cook or order for 4 | suggest cook or order |
| Start a group order after Confirm | create group order |
| Hindi search (reply in Hindi) | search restaurants |
| Open the survey | open validation survey |

- **No key:** badge reads "Rule-based (offline)" on every reply.
- **Key set (dummy value):** the model is unreachable here, so every reply fell back to the rules and said "Model unavailable, rules used". The key text was absent from every response and from the built files.
- **Not verified:** a real model call (no route to the model API from this environment); voice input and read-aloud (headless browser).
- Limits: one message at a time, no memory of earlier turns. Hindi replies are templates that need a native review. Proposal cards are in English.

## 4. Persistence: pass, with a caveat

- Late order, automatic credit: opening Track on an order past its window credits ₹50 to the wallet. After a reload the wallet still shows ₹50 and the credit is not paid twice.
- Wallet, bookings and the group membership survive a reload (device storage).
- Group page after a reload still shows the cut-off countdown and the savings meter.
- Two students in separate browsers: both listed, each with their own items and share after the discount; 5% tier for two people.
- **Caveat:** the group itself is held in server memory. A restart or redeploy of the server, or a free-tier sleep on Render, loses it. The device keeps the membership but the page shows an error and a link to start a new group.

## 5. Pilot: pass

- Four sliders: group discount, order cut-off (half-hour steps, default 8:30 pm), arrival window, automatic credit.
- Moving the window changes the on-time rate (72.0% at 30 minutes, 78.0% at 60, 69.0% at 15). Moving the credit changes refunds (4.8% at ₹50, 1.6% at ₹100) and the credit cost per 100 orders.
- Two metrics that no slider affects say "No change modelled". The page is labelled "Projections".
- Rules are in `projectPilot` with unit tests.

## 6. Banned words: pass

- `npm run smoke` reads the title and visible text of all 20 routes at two widths and fails on any of the five banned words. It passes.
- A search of `src` and `server` finds only test-helper names in unit tests (not shown to users).
- Not UI, left as is: the Git branch and Render setting are named `campus-go-demo`. Renaming is your call.

## 7. External calls: pass, with one flag

- **Browser:** zero third-party requests on all 20 routes (`npm run smoke` fails on any request that leaves the site). Fonts were loaded from Google Fonts until this check found it; they are now bundled.
- **Server, opt-in:** one call to the language model API, only when `AI_API_KEY` is set, server-side only.
- **Flag:** `/auth/callback` in `server/index.ts` is a leftover sign-in route that would call a token URL if four environment variables were set. It is inert without them. I kept it because that URL may be registered with Swiggy. If you will not use it, delete it and the variables.
- Confirm on Render that `AI_API_KEY` is the setting you want: if it is set there, the live assistant calls the model.
- No MCP code or `SWIGGY_MCP_URL` remains in the app, `render.yaml` or `.env.example`.

## 8. Build and tests: pass

- `npm run typecheck`: clean.
- `npm test`: 235 tests passing.
- `npm run build`: passes, 1,012 image references OK.
- `npm run smoke`: 20 routes at 2 widths OK. It was shown to fail on a removed photo.

## What works

Home, Discover with campus scoping, restaurant menus with customisation, group orders with cut-off and savings, cart, checkout with coupons and pilot free delivery, order tracking with automatic late credit, orders, Help hub, Price check, Insights, Validate (live charts), Pilot (live sliders), Dineout bookings, Occasions planner, Campus Pass streaks and referral card, the floating assistant and full assistant page, and photo credits.

## Still open

- 24 photo types not yet downloaded (every item already has a photo; these would make some more specific).
- Group orders in server memory (item 4).
- Real model call, voice input, Hindi review (item 3).
- Referral codes are generated but invites are not tracked and no reward is paid.
- Orders and payments are simulated on the device.
- The latest build has not been checked on the live Render site.
- The walkthrough has a script but no recording.
- `npm audit` reports advisories in dependencies; not reviewed.

## Removed

The MCP adapter and its settings, the source badge, the emoji tiles, the old single-file front end, and the earlier `server/assistant.ts` (replaced by the tool-based agent in `src/lib/agent/`).

## Added later: Jugaad Mode and Talk to a person

- Jugaad Mode (Discover): pass. Presets and custom ranges change the Top pick; price high to low keeps the pick pinned; settings persist; unit tests in `src/lib/deals.test.ts`.
- Talk to a person: pass in a two-browser test (student and executive desk) at phone and laptop widths. Caveats: needs a human on `/executive` to answer; chats are in server memory; set `SUPPORT_DESK_PIN` on Render.

## Added later: Kya khaun? and city Food map

- Kya khaun?: pass. The "not very hungry, something sweet, not heavy, not too sugary" request (English, Hinglish and Devanagari) returns only light, lightly sweet dishes. Caveat: rule-based, so unusual phrasing may be missed; it says what it understood.
- City Food map: pass with mocked browser location near Victoria Memorial. Caveat: landmarks and foods are a hand-picked list of 27 places in 6 cities, not live data; coordinates are approximate.

## Added later: Swaad Wrap, Saath Mein

- Swaad Wrap: pass (slides, share card download, sample for empty history). Caveat: based on orders stored on the device; sample data shown when there are none.
- Saath Mein: pass in a two-browser test (ping, banner on the neighbour's device, join into a shared group, nicknames only). Caveats: in-app notifications only; pings and groups are in server memory; two real people must be on the site at the same time.

## Tiffin plans
- [x] `/tiffin` lists kitchens for the selected campus, filters by meal and veg.
- [x] Subscribe flow: slot with seats left, start date from tomorrow, hostel, 30-day quote.
- [x] My plans: skip with 8-hour notice, pause, resume, cancel.
- [x] `/kitchen` application form; desk lists applications on `/executive`.

## Aura (goals)
- [x] Set a goal (type, target, stretch, deadline); validation and 3-goal limit.
- [x] Close with a number and proof photo; win needs proof; goals lock for 30 minutes.
- [x] Reward coupon appears in the cart, applies, and is used up by an order; 2 rewards a week.
- [x] Assistant tab shows running goals; Home banner and header link.

## Head-to-head challenges
- [x] Create a challenge, share a code or link, a second student joins with it.
- [x] Opponent's result hidden until you submit; higher number wins; ties and no-shows have no winner.
- [x] Loser can confirm or dispute; winner claims the reward after confirmation or 60 minutes.
- [x] Only nicknames are shared between students.

## Aura games, Green Flag, Explorer
- [x] Foodle, Mix & Match and Rare Take play once a day; progress survives a refresh; same puzzle for everyone that day.
- [x] Rare Take pays more for rarer answers; one vote per device per day.
- [x] Daily streak boosts Aura; Aura can be redeemed for a cart coupon.
- [x] Green Flag: check in once a day, 3 of 4 habits is a healthy day, streak goal pays a reward, a missed day breaks it.
- [x] Explorer: orders and Dineout bookings count unique places; milestones 3, 6 and 10 can be claimed once each.
