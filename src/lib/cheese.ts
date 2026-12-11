// Cheesy one-liners, the kind food apps send. Picked by a seed so they rotate but never flicker between renders.
export type CheeseKind = 'general' | 'cart' | 'checkout' | 'track' | 'late' | 'member' | 'join';

const LINES: Record<CheeseKind, string[]> = {
  general: [
    'Pizza is just a hug with extra cheese. 🍕',
    'Tum mile ho jabse, bas khana yaad aata hai. 🍛',
    'Life is short. Order the biryani. 🍚',
    'Padhai ka tension? Khaane se solve hoga. 📚🍟',
    'Roz ek samosa, doctor ko bhool jaa. 🥟',
    'Khaana khaaya kya? Nahi? Toh yeh kya kar rahe ho! 😄',
    'Dil mein pyaar, plate mein pyaaz. 🧅',
    'Aaj ka plan: khaana, phir khaana, phir thoda aur khaana. 😋',
    'Cheesy line loading... order mein extra cheese dalo. 🧀',
    'Hostel ka khaana bore? Hum hain na. 🛵',
    'Chai pe charcha, ya chai ke saath samosa? Dono. ☕',
    'Your stomach called. It says "please".',
    'Burger toh bahana hai, tumse milne ka. 🍔',
    'Momos ki tarah, hum bhi tumhare liye steam ho rahe hain. 🥟',
    'Ek plate pyaar, ek plate paratha. 🫓',
  ],
  cart: [
    'Cart mein jagah khaali hai, thoda aur bhar do. 🛒',
    'Fries add kar lo. Fries before guys. 🍟',
    'Aur kuch? Aap bol dijiye, hum le aayenge. 😉',
    'Dessert skip mat karna. Yeh sweet suggestion hai. 🍰',
    'Cart bharo, bhookh bhagao. 🛒',
  ],
  checkout: [
    'Bas ek tap, phir sirf intezaar aur khushboo. 🤤',
    'Order daalo, phir hum sambhal lenge. 🫡',
    'Paisa gaya, khushi aayi. 🥳',
    'Yeh button dabao, bhookh ko bye bolo. 👋',
    'Sab set hai. Ab bas gate pe pahunch jao. 🚪',
  ],
  track: [
    'Sabr ka phal meetha hota hai. Aur khaana garam. 🍲',
    'Rider ne chai nahi, aapka khaana uthaya hai. 🛵',
    'Thoda sa intezaar, zyada sa swaad. ⏳',
    'Khaana raaste mein hai. Plate taiyaar rakho. 🍽️',
  ],
  late: [
    'Raat ke 12 baje bhookh lagi? Tum akele nahi ho. 🌙',
    'Midnight maggi mood? Gate ka time check kar lo. 🍜',
    'Raat jawan hai, aur bhookh bhi. 🌃',
    'Late night cravings? Hum judge nahi karte. 😌',
  ],
  member: [
    'Member ho, toh delivery free. Bhookh mubarak! 🎟️',
    'Campus Pass: kam kharcha, zyada khaana. 🎟️',
    'Aapka pass kaam kar raha hai. Bas khana khaiye. 😎',
  ],
  join: [
    'Campus Pass join karo, free delivery ₹199+ pe. Sirf pilot mein free hai. 🎟️',
    'Member ban jao: 5% off aur free delivery. Rules sab saaf-saaf dikhte hain. 🎟️',
    'Roz order karte ho? Pass le lo, bachat free hai. 💸',
    'Pass join karo. Kya pata kab kaam aa jaaye. 😉',
  ],
};

export function cheese(kind: CheeseKind, seed: number): string {
  const pool = LINES[kind];
  return pool[Math.abs(Math.floor(seed)) % pool.length];
}

/** The line for the notification bubble. Mixes kinds by context so it does not feel random. */
export function bubbleLine(opts: { tick: number; hourIST: number; cartCount: number; member: boolean; path: string }): string {
  const { tick, hourIST, cartCount, member, path } = opts;
  const pick: CheeseKind[] = ['general'];
  if (cartCount > 0 || path.startsWith('/cart')) pick.push('cart');
  if (path.startsWith('/checkout')) pick.push('checkout');
  if (path.startsWith('/track')) pick.push('track');
  if (hourIST >= 22 || hourIST < 4) pick.push('late');
  pick.push(member ? 'member' : 'join');
  const kind = pick[tick % pick.length];
  return cheese(kind, Math.floor(tick / pick.length) + tick);
}
