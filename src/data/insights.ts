// Content from the student insights report (Dec 5, 2026). Evidence is a starting hypothesis, not validated demand.

export const REPORT_LIMITS =
  'Two interviews and anecdotal online posts are a starting hypothesis, not validated demand. The brief requires on-campus validation before any solution is chosen.';

export const INSIGHTS = [
  { n: 1, title: 'Price perception decides platform choice more than features do.', body: 'Both interviewees and the Reddit posts compare prices with rivals. For Swiggy, the price gap is a bigger lever than any new feature. Check price parity on campus before building anything new.' },
  { n: 2, title: 'Discounts only move occasional users above a threshold.', body: 'Interview 2 says a discount of about ₹100 or more would change a decision to cook. For Swiggy, offers should be tied to order size or group size, not given as a blanket discount.' },
  { n: 3, title: 'Batch delivery is the most disliked experience.', body: 'Both interviews name it. Reddit posts describe late partner assignment, cancellations near gate closing, and refunds that never arrive. Group ordering depends on batching, so reliable arrival times must come first.' },
  { n: 4, title: 'Customer support fails when it matters most.', body: 'Interview 2 describes repeated replies, slow responses and no fix. Reddit users report unpaid refunds. Automatic compensation for missed windows could remove many of those contacts.' },
  { n: 5, title: 'Ranking favours partner restaurants over quality.', body: 'Interview 2 says mid-quality restaurants appear at the top. A quality-first default is a low-cost change.' },
  { n: 6, title: 'Too many choices create confusion.', body: 'A long list of restaurants confuses customers. Curated campus lists narrow choice without hiding options.' },
  { n: 7, title: 'UI and payments are not the problem.', body: 'Both interviewees report smooth payments and no UI issues. Spend on delivery reliability and pricing first, not on redesigning the app.' },
  { n: 8, title: 'Campus location limits supply.', body: 'A Reddit post says campuses are often outside the city, so few good restaurants are nearby. Group ordering needs enough students at one restaurant to unlock discounts, so supply must be checked before launch.' },
  { n: 9, title: 'Food sharing is a real behaviour, but the evidence is anecdotal.', body: 'One Reddit post describes sharing a biryani with roommates. This supports group ordering as a concept, but it needs testing on campus.' },
  { n: 10, title: 'Cooking is a real substitute for students.', body: 'Interview 2 is split 50–50 between cooking and ordering. Target the moments when a student is deciding whether to cook, such as late evenings and exam weeks.' },
];

export const PAIN_POINTS = [
  { rank: 1, pain: 'Late or unreliable delivery, mainly from batch orders', evidence: 'Both interviews; Reddit on late partner assignment and late-night cancellations', strength: '2 interviews + public reviews', answer: 'Hostel group order with a fixed cut-off and a guaranteed arrival window. Missed windows get an automatic credit.', page: '/group' },
  { rank: 2, pain: "Prices and listings look higher than rivals'", evidence: 'Both interviews; Reddit comparison with Blinkit, Zepto and JioMart', strength: '2 interviews + public reviews', answer: 'Campus Price Check on eight common dishes, with the gap per dish. Checkout shows every discount.', page: '/price-check' },
  { rank: 3, pain: 'Customer support is slow, repetitive and does not fix the problem', evidence: 'Interview 2; Reddit on unpaid refunds', strength: '1 interview + public reviews', answer: 'Help hub with one card per issue. A late order gets a wallet credit right away. Other issues are recorded as a case, and a refund shows its status.', page: '/help' },
  { rank: 4, pain: 'Ranking favours partner restaurants over quality; too many choices', evidence: 'Interview 2; summary of customer issues', strength: '1 interview + summary', answer: 'Top rated by default, a "Why this rank" note, and Campus Picks capped at six.', page: '/discover' },
  { rank: 5, pain: 'Subscription thresholds and small cash offers feel like a trap', evidence: 'Reddit on the ₹199 threshold and ₹25 cash back on ₹599 orders', strength: 'public reviews only', answer: 'Thresholds stated before the user reaches them, and offers tied to group or order size.', page: '/checkout' },
  { rank: 6, pain: 'Few good restaurants near campus', evidence: 'Reddit on campuses outside the city', strength: 'public reviews only', answer: 'Campus Supply indicator shows whether there are enough restaurants for group orders.', page: '/discover' },
];

export const OPEN_QUESTIONS = [
  'Survey a larger sample of hostel and day-scholar students on campus to test the group-ordering need.',
  'Measure how often batch deliveries miss their window, and by how much, before promising an arrival time.',
  'Check whether the ₹100 threshold holds with more interviewees.',
  'Get real price data to size the gap between Swiggy and rivals on the same dishes.',
  'Confirm whether group orders lower or raise cost per delivery at realistic group sizes.',
  'Count the restaurants that deliver to each shortlisted campus, to see whether supply can support group orders.',
];
