# Campus Go: TODO

Status: prototype live on Render; callback route in place; waiting on Swiggy MCP access.

## Waiting on Swiggy
- [ ] Builder Club application submitted with callback `https://swiggy-campus-go.onrender.com/auth/callback`
- [ ] Swiggy approval and credentials (client ID, client secret, token URL)
- [ ] Set `SWIGGY_CLIENT_ID`, `SWIGGY_CLIENT_SECRET`, `SWIGGY_TOKEN_URL` in Render

## Backend (after access)
- [ ] Store the token per session after the callback (Step 8)
- [ ] "Connect Swiggy" button and sign-in redirect
- [ ] Read-only MCP tools first: restaurants, menus, Instamart products
- [ ] Cart and order tools, then Dine Out booking

## Frontend
- [ ] Replace sample restaurants, products and bookings with live data
- [ ] Own color palette (not Swiggy's exact palette or look)
- [ ] Real food photos: licensed images (Wikimedia Commons with credit) or user-supplied photos
- [ ] Group order: shared cart, split bill, one delivery point
- [ ] Better chat assistant (tied to MCP tools)

## Checks before sharing
- [ ] Confirm with organizers before publicly sharing the prototype or video (consent rule)
