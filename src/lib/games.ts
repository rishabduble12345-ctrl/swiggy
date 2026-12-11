// Daily food games: Foodle (word guess), Mix & Match (group the dishes) and Rare Take (the rarer your pick, the more Aura).
// Every player gets the same puzzle on the same India-time day. Pure functions; server and browser share them.
import { todayIST } from './tiffin';

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const pickFor = <T,>(list: T[], key: string, salt: string): T => list[hash(`${salt}:${key}`) % list.length];

// ---- Foodle ----
export const FOODLE_WORDS = ['PIZZA', 'PASTA', 'BREAD', 'CURRY', 'SALAD', 'SUSHI', 'TACOS', 'MANGO', 'LASSI', 'GRAPE', 'LEMON', 'ONION', 'CHAAT', 'PAPAD', 'KULFI', 'SAUCE', 'CREAM', 'BAGEL', 'WAFER', 'CHIPS', 'FRIES', 'STEAK', 'NACHO', 'PRAWN', 'DONUT', 'MOMOS', 'CHAAS', 'HONEY', 'SPICE', 'BASIL', 'CHILI', 'PEACH', 'GUAVA', 'OLIVE', 'TOAST', 'JUICE', 'SHAKE', 'BROTH', 'RAITA', 'WHEAT', 'BEANS', 'MOCHA', 'LATTE', 'SWEET', 'CANDY', 'FUDGE', 'PEPPER', 'BERRY', 'CRUST', 'DOSAS'].filter((w) => w.length === 5);
export const FOODLE_TRIES = 6;
export const foodleAnswer = (key: string) => pickFor(FOODLE_WORDS, key, 'foodle');

export type Tile = 'hit' | 'near' | 'miss';
/** Wordle scoring, with repeated letters handled properly. */
export function scoreGuess(guess: string, answer: string): Tile[] {
  const g = guess.toUpperCase().split(''), a = answer.toUpperCase().split('');
  const out: Tile[] = g.map(() => 'miss');
  const left: Record<string, number> = {};
  a.forEach((ch, i) => { if (g[i] === ch) out[i] = 'hit'; else left[ch] = (left[ch] ?? 0) + 1; });
  g.forEach((ch, i) => { if (out[i] !== 'hit' && left[ch] > 0) { out[i] = 'near'; left[ch]--; } });
  return out;
}
export const validGuess = (g: string) => /^[A-Za-z]{5}$/.test(g);
/** Solving early pays more; trying at all still counts. */
export const foodlePoints = (solved: boolean, tries: number) => (solved ? 120 - (Math.max(1, tries) - 1) * 15 : 10);

// ---- Mix & Match ----
export type MixGroup = { name: string; items: string[] };
export const MIX_PUZZLES: MixGroup[][] = [
  [{ name: 'Breakfast', items: ['IDLI', 'DOSA', 'POHA', 'UPMA'] }, { name: 'Street food', items: ['PANI PURI', 'BHEL', 'VADA PAV', 'SEV PURI'] }, { name: 'Desserts', items: ['JALEBI', 'KULFI', 'RASGULLA', 'GULAB JAMUN'] }, { name: 'Drinks', items: ['LASSI', 'CHAAS', 'NIMBU PANI', 'JALJEERA'] }],
  [{ name: 'Breads', items: ['NAAN', 'ROTI', 'PARATHA', 'KULCHA'] }, { name: 'Dal and curry', items: ['RAJMA', 'CHOLE', 'KADHI', 'SAMBAR'] }, { name: 'Rice dishes', items: ['BIRYANI', 'PULAO', 'KHICHDI', 'LEMON RICE'] }, { name: 'Snacks', items: ['SAMOSA', 'PAKORA', 'KACHORI', 'DHOKLA'] }],
  [{ name: 'Fruits', items: ['MANGO', 'GUAVA', 'PAPAYA', 'LYCHEE'] }, { name: 'Veggies', items: ['BHINDI', 'LAUKI', 'BAINGAN', 'KARELA'] }, { name: 'Spices', items: ['HALDI', 'JEERA', 'ELAICHI', 'HING'] }, { name: 'Dairy', items: ['PANEER', 'DAHI', 'GHEE', 'KHOYA'] }],
  [{ name: 'Italian', items: ['LASAGNA', 'RISOTTO', 'GNOCCHI', 'BRUSCHETTA'] }, { name: 'Chinese', items: ['MANCHURIAN', 'CHOW MEIN', 'HAKKA', 'DIM SUM'] }, { name: 'Mexican', items: ['BURRITO', 'NACHOS', 'QUESADILLA', 'TACO'] }, { name: 'Japanese', items: ['SUSHI', 'RAMEN', 'TEMPURA', 'MISO'] }],
  [{ name: 'Bengali', items: ['LUCHI', 'MISHTI DOI', 'SHUKTO', 'ROSOGOLLA'] }, { name: 'Gujarati', items: ['THEPLA', 'KHAKHRA', 'UNDHIYU', 'FAFDA'] }, { name: 'Punjabi', items: ['SARSON SAAG', 'MAKKI ROTI', 'AMRITSARI KULCHA', 'LASSI'] }, { name: 'South Indian', items: ['RASAM', 'APPAM', 'MEDU VADA', 'PONGAL'] }],
].map((p) => p.map((g) => ({ ...g, items: [...g.items] })));
// Lassi would sit in two places in the last puzzle, so swap it out.
MIX_PUZZLES[4][2].items[3] = 'PINNI';

export const MIX_MISTAKES = 4;
export const mixPuzzle = (key: string): MixGroup[] => pickFor(MIX_PUZZLES, key, 'mix');
/** The 16 items in a fixed shuffled order for the day. */
export const mixBoard = (key: string): string[] => mixPuzzle(key).flatMap((g) => g.items).map((it) => ({ it, h: hash(`${key}:${it}`) })).sort((a, b) => a.h - b.h).map((x) => x.it);

export type MixCheck = { kind: 'group'; index: number } | { kind: 'close' } | { kind: 'wrong' };
export function checkMix(picked: string[], key: string): MixCheck {
  const groups = mixPuzzle(key);
  let best = 0, idx = -1;
  groups.forEach((g, i) => { const n = picked.filter((p) => g.items.includes(p)).length; if (n > best) { best = n; idx = i; } });
  if (picked.length === 4 && best === 4) return { kind: 'group', index: idx };
  return best === 3 ? { kind: 'close' } : { kind: 'wrong' };
}
export const mixPoints = (groupsFound: number, mistakes: number) => 10 + groupsFound * 25 + (groupsFound === 4 && mistakes === 0 ? 40 : 0);

// ---- Rare Take ----
export type Take = { id: string; q: string; options: string[]; start: number[] };  // start = an opening estimate of how campus answers, out of 100
export const TAKES: Take[] = [
  { id: 't1', q: 'Best late-night hostel snack?', options: ['Maggi', 'Biryani', 'Chai and biscuits', 'Cold coffee'], start: [45, 25, 20, 10] },
  { id: 't2', q: 'Pineapple on pizza?', options: ['Yes, always', 'Never', 'Only if free', 'Pizza is pizza'], start: [20, 55, 10, 15] },
  { id: 't3', q: 'Best way to eat a samosa?', options: ['With chutney', 'With chole', 'Crushed in chaat', 'Plain, hot'], start: [50, 20, 20, 10] },
  { id: 't4', q: 'Pick one for exam night', options: ['Coffee', 'Chocolate', 'Fried snacks', 'Fruit'], start: [40, 25, 30, 5] },
  { id: 't5', q: 'Perfect biryani side?', options: ['Raita', 'Salan', 'Boiled egg', 'Just biryani'], start: [60, 15, 10, 15] },
  { id: 't6', q: 'Dosa order?', options: ['Masala dosa', 'Plain dosa', 'Cheese dosa', 'Rava dosa'], start: [60, 10, 20, 10] },
  { id: 't7', q: 'Chai or coffee?', options: ['Chai', 'Coffee', 'Both', 'Neither'], start: [48, 38, 10, 4] },
  { id: 't8', q: 'Best momos?', options: ['Steamed', 'Fried', 'Tandoori', 'Kurkure'], start: [40, 30, 20, 10] },
  { id: 't9', q: 'Weirdest food combo you love?', options: ['Maggi and cheese', 'Rasgulla and chaat', 'Curd and sugar', 'Nutella and chips'], start: [40, 5, 45, 10] },
  { id: 't10', q: 'First thing you eat from a thali?', options: ['Dessert', 'Rice', 'Roti', 'Papad'], start: [15, 35, 35, 15] },
  { id: 't11', q: 'Ideal breakfast after a night-out?', options: ['Parathas', 'Poha', 'Eggs', 'Skip it'], start: [45, 15, 20, 20] },
  { id: 't12', q: 'Which dessert wins?', options: ['Gulab jamun', 'Ice cream', 'Brownie', 'Jalebi'], start: [30, 35, 25, 10] },
  { id: 't13', q: 'Hostel mess crime number one?', options: ['Watery dal', 'Rubbery roti', 'Same sabzi again', 'Cold food'], start: [30, 20, 40, 10] },
  { id: 't14', q: 'Pick a street snack', options: ['Pani puri', 'Vada pav', 'Momos', 'Kathi roll'], start: [40, 25, 25, 10] },
];
export const takeFor = (key: string): Take => pickFor(TAKES, key, 'take');
/** The rarer your pick, the more Aura you get. */
export const rarityPoints = (share: number) => Math.round(25 + 100 * (1 - Math.min(0.95, Math.max(0.02, share))));
export const rarityLabel = (share: number) => (share < 0.1 ? 'Ultra rare' : share < 0.25 ? 'Rare' : share < 0.5 ? 'Common' : 'Everyone said this');

export const today = (now = Date.now()) => todayIST(now);
