// Instamart basket items on the bundled campus dataset. Fictional products and prices, emoji instead of photos.
export type MartItem = { id: string; name: string; unit: string; price: number; emoji: string; category: MartCategory; gst: number };
export type MartCategory = 'Late-night snacks' | 'Drinks' | 'Hostel essentials' | 'Study kit';
export const MART_CATEGORIES: MartCategory[] = ['Late-night snacks', 'Drinks', 'Hostel essentials', 'Study kit'];

const m = (id: string, name: string, unit: string, price: number, emoji: string, category: MartCategory, gst: number): MartItem => ({ id, name, unit, price, emoji, category, gst });
export const MART_ITEMS: MartItem[] = [
  m('instant-noodles', 'Instant noodles, masala', '4 packs', 56, '🍜', 'Late-night snacks', 0.12),
  m('salted-chips', 'Salted potato chips', '90 g', 30, '🥔', 'Late-night snacks', 0.12),
  m('choco-cookies', 'Choco chip cookies', '150 g', 45, '🍪', 'Late-night snacks', 0.18),
  m('roasted-makhana', 'Roasted makhana, peri peri', '60 g', 65, '🍿', 'Late-night snacks', 0.12),
  m('peanut-chikki', 'Peanut chikki', '200 g', 50, '🥜', 'Late-night snacks', 0.05),
  m('bread-slices', 'Sandwich bread', '400 g', 42, '🍞', 'Late-night snacks', 0),
  m('peanut-butter', 'Peanut butter, crunchy', '340 g', 149, '🥜', 'Late-night snacks', 0.12),
  m('cold-coffee-can', 'Cold coffee can', '200 ml', 55, '🥤', 'Drinks', 0.28),
  m('energy-drink', 'Energy drink', '250 ml', 110, '⚡', 'Drinks', 0.28),
  m('mineral-water', 'Packaged water', '1 L × 2', 40, '💧', 'Drinks', 0.18),
  m('masala-chai-pack', 'Masala chai premix', '10 sachets', 99, '☕', 'Drinks', 0.05),
  m('lemon-soda', 'Lemon soda', '300 ml', 25, '🍋', 'Drinks', 0.28),
  m('detergent-sachet', 'Detergent powder', '500 g', 75, '🧺', 'Hostel essentials', 0.18),
  m('bathing-soap', 'Bathing soap', '3 bars', 120, '🧼', 'Hostel essentials', 0.18),
  m('toothpaste', 'Toothpaste', '100 g', 65, '🪥', 'Hostel essentials', 0.18),
  m('tissues', 'Tissue box', '100 pulls', 55, '🧻', 'Hostel essentials', 0.12),
  m('hangers', 'Plastic hangers', 'pack of 6', 99, '👕', 'Hostel essentials', 0.18),
  m('mosquito-coil', 'Mosquito repellent refill', '1 refill', 85, '🦟', 'Hostel essentials', 0.18),
  m('notebook-pack', 'Ruled notebooks', 'pack of 3', 120, '📓', 'Study kit', 0.12),
  m('gel-pens', 'Gel pens', 'pack of 5', 50, '🖊️', 'Study kit', 0.18),
  m('highlighters', 'Highlighters', 'pack of 4', 70, '🖍️', 'Study kit', 0.18),
  m('sticky-notes', 'Sticky notes', '100 sheets', 45, '🗒️', 'Study kit', 0.12),
  m('extension-cord', 'Extension cord, 3 sockets', '2 m', 249, '🔌', 'Study kit', 0.18),
  m('usb-cable', 'USB-C charging cable', '1 m', 199, '🔋', 'Study kit', 0.18),
];
export const martItem = (id: string) => MART_ITEMS.find((x) => x.id === id);
