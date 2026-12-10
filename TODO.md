# Swiggy Campus: TODO

Status (2026-12-10): full app rebuilt. Runs locally and passes unit tests and a browser flow test. Waiting on Swiggy access for live data.

## Waiting on Swiggy
- [ ] Builder Club application submitted with callback `https://swiggy-campus-go.onrender.com/auth/callback`
- [ ] Swiggy approval and credentials (client ID, client secret, token URL)
- [ ] Set `SWIGGY_CLIENT_ID`, `SWIGGY_CLIENT_SECRET`, `SWIGGY_TOKEN_URL` in Render

## Before submitting
- [ ] Set the Render service build command to `npm ci && npm run build`, start to `npm start`, health check to `/health`
- [ ] Set `AI_API_KEY` if the model-backed assistant should run
- [ ] Check every route on phone and desktop on the live URL
- [ ] Confirm with the organisers before publicly sharing the prototype or video (consent rule)

## After access
- [ ] Live data source: not planned. The app runs on the bundled dataset with no external API.
- [ ] Real food photos: licensed images (with credit) or supplied photos
- [ ] Group orders in a database instead of memory
- [ ] Record the 3-minute walkthrough from `docs/walkthrough-script.md`
