// Small cloud kitchens and tiffin makers that serve campuses on a monthly plan. All names, prices and seats are illustrative.
export type MealType = 'breakfast' | 'lunch' | 'dinner';
export type DaysSpec = 'mon-sat' | 'mon-sun';
export type TiffinPlan = {
  id: string; meal: MealType; name: string; pricePerMeal: number; veg: boolean; days: DaysSpec;
  slots: string[];          // "HH:MM-HH:MM", India time
  seatsPerSlot: number;     // how many students the kitchen can serve in each slot
  includes: string[];       // what a typical meal has
};
export type Kitchen = {
  id: string; name: string; tagline: string; emoji: string; colors: [string, string]; area: string;
  rating: number; ratingCount: number; since: string; campusIds: string[]; badges: string[]; plans: TiffinPlan[];
};

const ALL = ['lakeview', 'harbor-ridge', 'maple-hill', 'riverbank'];

export const KITCHENS: Kitchen[] = [
  { id: 'maa-ka-tiffin', name: 'Maa Ka Tiffin', tagline: 'Ghar jaisa khaana, no extra tel', emoji: '🍱', colors: ['#F59F00', '#E8590C'], area: 'Near Gate 2', rating: 4.6, ratingCount: 812, since: '2019', campusIds: ['lakeview', 'maple-hill'], badges: ['Home-style', 'Less oil'],
    plans: [
      { id: 'maa-lunch', meal: 'lunch', name: 'Daily thali', pricePerMeal: 85, veg: true, days: 'mon-sat', slots: ['12:30-13:00', '13:00-13:30', '13:30-14:00'], seatsPerSlot: 20, includes: ['2 sabzi', 'dal', '4 roti', 'rice', 'salad'] },
      { id: 'maa-dinner', meal: 'dinner', name: 'Dinner thali', pricePerMeal: 80, veg: true, days: 'mon-sat', slots: ['19:30-20:00', '20:00-20:30', '20:30-21:00'], seatsPerSlot: 20, includes: ['sabzi', 'dal', '4 roti', 'rice'] },
    ] },
  { id: 'hostel-handi', name: 'Hostel Handi', tagline: 'North Indian, veg and non-veg', emoji: '🍛', colors: ['#FA5252', '#C92A2A'], area: 'Market road', rating: 4.3, ratingCount: 604, since: '2021', campusIds: ALL, badges: ['Non-veg days', 'Big portions'],
    plans: [
      { id: 'handi-lunch-veg', meal: 'lunch', name: 'Veg lunch box', pricePerMeal: 95, veg: true, days: 'mon-sat', slots: ['12:00-12:30', '13:00-13:30', '14:00-14:30'], seatsPerSlot: 25, includes: ['paneer or sabzi', 'dal', '4 roti', 'jeera rice'] },
      { id: 'handi-lunch-nv', meal: 'lunch', name: 'Chicken lunch box', pricePerMeal: 130, veg: false, days: 'mon-sat', slots: ['12:00-12:30', '13:00-13:30'], seatsPerSlot: 15, includes: ['chicken curry', 'dal', '3 roti', 'rice'] },
      { id: 'handi-dinner', meal: 'dinner', name: 'Dinner box', pricePerMeal: 100, veg: true, days: 'mon-sun', slots: ['20:00-20:30', '21:00-21:30'], seatsPerSlot: 25, includes: ['paneer or sabzi', 'dal', '4 roti', 'rice'] },
    ] },
  { id: 'dabba-express', name: 'Dabba Express', tagline: 'Budget thali, on time every time', emoji: '🥘', colors: ['#74C0FC', '#1971C2'], area: 'Hostel Lane', rating: 4.1, ratingCount: 1290, since: '2018', campusIds: ALL, badges: ['Under ₹70', 'Quick slots'],
    plans: [
      { id: 'dabba-lunch', meal: 'lunch', name: 'Student thali', pricePerMeal: 65, veg: true, days: 'mon-sat', slots: ['12:00-12:30', '12:30-13:00', '13:00-13:30', '13:30-14:00'], seatsPerSlot: 40, includes: ['sabzi', 'dal', '3 roti', 'rice'] },
      { id: 'dabba-dinner', meal: 'dinner', name: 'Student thali', pricePerMeal: 65, veg: true, days: 'mon-sat', slots: ['19:30-20:00', '20:00-20:30', '20:30-21:00'], seatsPerSlot: 40, includes: ['sabzi', 'dal', '3 roti', 'rice'] },
    ] },
  { id: 'green-bowl', name: 'Green Bowl Kitchen', tagline: 'Healthy bowls and high-protein meals', emoji: '🥗', colors: ['#69DB7C', '#2B8A3E'], area: 'Tech Park Court', rating: 4.5, ratingCount: 420, since: '2022', campusIds: ['lakeview', 'harbor-ridge', 'riverbank'], badges: ['High protein', 'Low oil'],
    plans: [
      { id: 'green-lunch', meal: 'lunch', name: 'Protein bowl', pricePerMeal: 140, veg: true, days: 'mon-sat', slots: ['12:30-13:00', '13:00-13:30'], seatsPerSlot: 12, includes: ['grain', 'paneer or sprouts', 'veggies', 'dip'] },
      { id: 'green-dinner-nv', meal: 'dinner', name: 'Grilled chicken bowl', pricePerMeal: 160, veg: false, days: 'mon-sat', slots: ['19:30-20:00', '20:30-21:00'], seatsPerSlot: 10, includes: ['grilled chicken', 'rice or quinoa', 'veggies'] },
    ] },
  { id: 'madras-meals', name: 'Madras Meals', tagline: 'Idli, dosa and proper sambar meals', emoji: '🫓', colors: ['#FFD43B', '#F08C00'], area: 'Temple Road', rating: 4.4, ratingCount: 530, since: '2020', campusIds: ALL, badges: ['South Indian', 'Breakfast'],
    plans: [
      { id: 'madras-bf', meal: 'breakfast', name: 'Tiffin breakfast', pricePerMeal: 55, veg: true, days: 'mon-sat', slots: ['07:30-08:00', '08:00-08:30', '08:30-09:00'], seatsPerSlot: 30, includes: ['idli or dosa', 'sambar', 'chutneys'] },
      { id: 'madras-lunch', meal: 'lunch', name: 'Meals', pricePerMeal: 90, veg: true, days: 'mon-sun', slots: ['12:30-13:00', '13:00-13:30'], seatsPerSlot: 20, includes: ['rice', 'sambar', 'rasam', 'poriyal', 'curd'] },
    ] },
  { id: 'bong-bhoj', name: 'Bong Bhoj', tagline: 'Maacher jhol and a proper Bengali lunch', emoji: '🐟', colors: ['#B197FC', '#5F3DC4'], area: 'Lakeside Strip', rating: 4.7, ratingCount: 366, since: '2017', campusIds: ['lakeview', 'riverbank'], badges: ['Bengali', 'Fish days'],
    plans: [
      { id: 'bong-lunch-nv', meal: 'lunch', name: 'Fish or egg meal', pricePerMeal: 125, veg: false, days: 'mon-sat', slots: ['13:00-13:30', '13:30-14:00'], seatsPerSlot: 14, includes: ['rice', 'dal', 'bhaja', 'fish or egg curry'] },
      { id: 'bong-lunch-v', meal: 'lunch', name: 'Veg Bengali meal', pricePerMeal: 95, veg: true, days: 'mon-sat', slots: ['13:00-13:30', '13:30-14:00'], seatsPerSlot: 14, includes: ['rice', 'dal', 'bhaja', 'paneer or posto'] },
    ] },
  { id: 'parantha-point', name: 'Sunrise Parantha Point', tagline: 'Hot parathas before your 9 am class', emoji: '🫓', colors: ['#FFA94D', '#D9480F'], area: 'Main Gate Chowk', rating: 4.2, ratingCount: 701, since: '2021', campusIds: ['lakeview', 'maple-hill', 'harbor-ridge'], badges: ['Breakfast', 'Early slots'],
    plans: [
      { id: 'parantha-bf', meal: 'breakfast', name: 'Parantha combo', pricePerMeal: 60, veg: true, days: 'mon-sat', slots: ['07:00-07:30', '07:30-08:00', '08:00-08:30'], seatsPerSlot: 25, includes: ['2 parathas', 'curd', 'pickle', 'chai'] },
    ] },
  { id: 'protein-pack', name: 'Protein Pack', tagline: 'Gym-friendly meals with macros listed', emoji: '💪', colors: ['#38D9A9', '#087F5B'], area: 'Stadium Corner', rating: 4.4, ratingCount: 288, since: '2023', campusIds: ALL, badges: ['Macros listed', 'Gym'],
    plans: [
      { id: 'pack-lunch-nv', meal: 'lunch', name: 'Chicken and rice box', pricePerMeal: 150, veg: false, days: 'mon-sat', slots: ['12:30-13:00', '13:30-14:00'], seatsPerSlot: 12, includes: ['200 g chicken', 'rice', 'veggies', '35 g protein'] },
      { id: 'pack-dinner-v', meal: 'dinner', name: 'Paneer and dal box', pricePerMeal: 125, veg: true, days: 'mon-sat', slots: ['19:30-20:00', '20:30-21:00'], seatsPerSlot: 12, includes: ['paneer', 'dal', 'roti', '28 g protein'] },
    ] },
  { id: 'jain-jyoti', name: 'Jain Jyoti Tiffin', tagline: 'Strict Jain food, no onion or garlic', emoji: '🪔', colors: ['#FFE066', '#E67700'], area: 'Temple Road', rating: 4.6, ratingCount: 190, since: '2016', campusIds: ['lakeview', 'maple-hill'], badges: ['Jain', 'Pure veg'],
    plans: [
      { id: 'jain-lunch', meal: 'lunch', name: 'Jain thali', pricePerMeal: 90, veg: true, days: 'mon-sat', slots: ['12:30-13:00', '13:00-13:30'], seatsPerSlot: 12, includes: ['sabzi', 'dal', 'roti', 'rice', 'sweet on Sundays'] },
      { id: 'jain-dinner', meal: 'dinner', name: 'Jain dinner', pricePerMeal: 85, veg: true, days: 'mon-sat', slots: ['19:00-19:30', '19:30-20:00'], seatsPerSlot: 12, includes: ['sabzi', 'dal', 'roti', 'khichdi'] },
    ] },
  { id: 'late-khichdi', name: 'Late Night Khichdi Co.', tagline: 'Comfort food for the study-all-night crowd', emoji: '🌙', colors: ['#9775FA', '#364FC7'], area: 'Hostel Lane', rating: 4.3, ratingCount: 455, since: '2022', campusIds: ALL, badges: ['Late slots', 'Comfort food'],
    plans: [
      { id: 'khichdi-late', meal: 'dinner', name: 'Late khichdi box', pricePerMeal: 75, veg: true, days: 'mon-sun', slots: ['21:30-22:00', '22:00-22:30', '23:00-23:30'], seatsPerSlot: 18, includes: ['khichdi', 'kadhi or dal', 'papad', 'pickle'] },
    ] },
];

export const MEAL_LABEL: Record<MealType, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
export const MEAL_EMOJI: Record<MealType, string> = { breakfast: '🌅', lunch: '☀️', dinner: '🌙' };
export const getKitchen = (id: string) => KITCHENS.find((k) => k.id === id);
export const kitchensFor = (campusId: string) => KITCHENS.filter((k) => k.campusIds.includes(campusId));
export const findPlan = (planId: string) => { for (const k of KITCHENS) { const p = k.plans.find((x) => x.id === planId); if (p) return { kitchen: k, plan: p }; } return null; };
