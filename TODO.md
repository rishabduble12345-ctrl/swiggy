# Swiggy Campus: TODO

Status (2026-12-10): full app rebuilt. Runs locally and passes unit tests and a browser flow test. Waiting on Swiggy access for live data.

## Waiting on Swiggy
- [ ] Builder Club application submitted with callback `https://swiggy-campus-go.onrender.com/auth/callback`
- [ ] Swiggy approval and credentials (client ID, client secret, token URL, MCP URL)
- [ ] Set `SWIGGY_CLIENT_ID`, `SWIGGY_CLIENT_SECRET`, `SWIGGY_TOKEN_URL`, `SWIGGY_MCP_URL` in Render
- [ ] Map the real MCP tool names in `server/mcp.ts` (`TOOL_MAP`) after reading the server's tool list

## Before submitting
- [ ] Set the Render service build command to `npm ci && npm run build`, start to `npm start`, health check to `/health`
- [ ] Set `AI_API_KEY` if the model-backed assistant should run
- [ ] Check every route on phone and desktop on the live URL
- [ ] Confirm with the organisers before publicly sharing the prototype or video (consent rule)

## After access
- [ ] Replace sample restaurants and menus with live MCP data
- [ ] Real food photos: licensed images (with credit) or supplied photos
- [ ] Group orders in a database instead of memory
- [ ] Record the 3-minute walkthrough from `docs/walkthrough-script.md`
