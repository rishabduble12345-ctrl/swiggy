# Three-minute walkthrough

Open the live site on a phone-sized window first, then switch to a laptop for the dashboards. Start with a clean browser so the numbers match.

| Time | Screen | Say | Do |
| --- | --- | --- | --- |
| 0:00 | Home | "Students order late, alone, and pay full delivery. Swiggy Campus fixes three things: group savings, a delivery promise, and a helper." | Show the banner, the cook-or-order nudge and Campus Picks. |
| 0:20 | Discover | "Sixty-plus restaurants, filtered to the campus I pick." | Switch campus to Maple Hill. Apply Veg and a sort. Open a restaurant. |
| 0:40 | Restaurant | "Menus have real choices. One restaurant per cart." | Add a dish with Customise. Point out the toast. |
| 1:00 | Group order | "Friends join one link. Three or more save up to 10%, with an 8:30 pm cut-off shown up front." | Start a group, show the invite link, savings meter and per-person split. |
| 1:20 | Checkout | "Free delivery on pilot campuses, a coupon, a tip." | Apply a code. Place the order. |
| 1:40 | Track | "Arrival comes with a 30-minute window. Miss it and ₹50 goes to the wallet, automatically." | Open the order that missed its window. Show the credit in the wallet. |
| 2:00 | Assistant | "Any time a student is stuck, the button in the corner helps." | Open it. Ask "Find biryani near me", then "Add 2 Garlic Bread". Show the confirm card, then press Confirm. Show the steps. |
| 2:25 | Validate | "We test the idea with students. Answers are stored on the device." | Submit one response. Show the live charts. |
| 2:40 | Pilot | "What would a pilot cost and save? Move the sliders." | Change the discount and credit. Show the projection update. Note that it is labelled as a projection. |
| 2:55 | Close | "Order together, save together, and a promise that pays back." | Return to Home. |

## Before recording

- Run `npm run build && npm start` and open http://localhost:3000, or use the Render link.
- Place one order and let its window pass so the late credit can be shown. Ordering again after a few minutes also works.
- Do not set `AI_API_KEY` for the recording unless you want to show the language model path. Without it the assistant badge reads "Rule-based (offline)".

## Say if asked

- Data is illustrative. Restaurants, prices and the three rival apps are sample data, and photos are freely licensed pictures with credits on the Photo credits page.
- Orders and payments are simulated on the device. No money moves.
