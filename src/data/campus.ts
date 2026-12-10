// Bundled campus dataset. All names, ratings and prices are fictional and illustrative.
// Read only through src/data/repository.ts.

import type { Dish, Restaurant } from './types';

// Restaurants as stored here. Repository adds the derived fields (cuisines, costForTwo, orderCount).
export type RawRestaurant = Omit<Restaurant, 'cuisines' | 'costForTwo' | 'orderCount' | 'campusIds'>;

export const CAMPUS = {
  name: 'Lakeview Campus',
  note: 'Illustrative campus',
  deliveryPoint: 'Campus Gate 2',
  hostels: ['Hostel A', 'Hostel B', 'Hostel C'],
};

export const RESTAURANTS: RawRestaurant[] = [
  { id: 'masala-lane', name: 'Masala Lane Biryani', cuisine: 'Biryani, Mughlai', rating: 4.5, ratingCount: 1820, etaMinutes: 30, priceBand: 2, veg: true, campusPick: true, colors: ['#F59F00', '#E8590C'], offer: 'Group of 3+ saves 10%' },
  { id: 'crust-co', name: 'Crust & Co. Pizza', cuisine: 'Pizza, Italian', rating: 4.3, ratingCount: 960, etaMinutes: 25, priceBand: 2, veg: true, campusPick: true, colors: ['#FFB400', '#D9480F'], offer: 'Free garlic bread on group orders' },
  { id: 'burger-yard', name: 'Burger Yard', cuisine: 'Burgers, Fast food', rating: 4.1, ratingCount: 740, etaMinutes: 20, priceBand: 1, veg: true, campusPick: true, colors: ['#94D82D', '#2B8A3E'], offer: 'Buy 1 get 1 fries' },
  { id: 'dosa-junction', name: 'Dosa Junction', cuisine: 'South Indian', rating: 4.6, ratingCount: 2210, etaMinutes: 35, priceBand: 1, veg: true, campusPick: true, colors: ['#FCC419', '#A0522D'], offer: 'Flat ₹50 off over ₹400' },
  { id: 'noodle-works', name: 'Noodle Works', cuisine: 'Chinese, Asian', rating: 3.9, ratingCount: 410, etaMinutes: 40, priceBand: 2, veg: true, campusPick: false, colors: ['#F76707', '#862E9C'], offer: 'Free delivery over ₹500' },
  { id: 'chai-corner', name: 'Chai Corner', cuisine: 'Snacks, Beverages', rating: 4.4, ratingCount: 1350, etaMinutes: 15, priceBand: 1, veg: true, campusPick: true, colors: ['#A97C50', '#5D4037'], offer: 'Chai at ₹20' },
  { id: 'grill-house', name: 'Grill House', cuisine: 'BBQ, Kebabs', rating: 4.2, ratingCount: 520, etaMinutes: 45, priceBand: 3, veg: false, campusPick: false, colors: ['#E03131', '#862E2E'], offer: '10% off on 5+ items' },
];

export const DISHES: Dish[] = [
  { id: 'd-chicken-biryani', name: 'Chicken Dum Biryani', price: 249, veg: 'nonveg', restaurantId: 'masala-lane' },
  { id: 'd-veg-biryani', name: 'Veg Biryani', price: 199, veg: 'veg', restaurantId: 'masala-lane' },
  { id: 'd-raita', name: 'Raita', price: 49, veg: 'veg', restaurantId: 'masala-lane' },
  { id: 'd-margherita', name: 'Margherita Pizza', price: 219, veg: 'veg', restaurantId: 'crust-co' },
  { id: 'd-pepperoni', name: 'Pepperoni Pizza', price: 349, veg: 'nonveg', restaurantId: 'crust-co' },
  { id: 'd-garlic-bread', name: 'Garlic Bread', price: 129, veg: 'veg', restaurantId: 'crust-co' },
  { id: 'd-veg-burger', name: 'Classic Veg Burger', price: 139, veg: 'veg', restaurantId: 'burger-yard' },
  { id: 'd-peri-fries', name: 'Peri Peri Fries', price: 99, veg: 'veg', restaurantId: 'burger-yard' },
  { id: 'd-masala-dosa', name: 'Masala Dosa', price: 110, veg: 'veg', restaurantId: 'dosa-junction' },
  { id: 'd-idli-vada', name: 'Idli Vada Combo', price: 90, veg: 'veg', restaurantId: 'dosa-junction' },
  { id: 'd-veg-noodles', name: 'Veg Hakka Noodles', price: 160, veg: 'veg', restaurantId: 'noodle-works' },
  { id: 'd-chilli-chicken-noodles', name: 'Chilli Chicken Noodles', price: 210, veg: 'nonveg', restaurantId: 'noodle-works' },
  { id: 'd-chai', name: 'Masala Chai', price: 20, veg: 'veg', restaurantId: 'chai-corner' },
  { id: 'd-sandwich', name: 'Veg Grilled Sandwich', price: 90, veg: 'veg', restaurantId: 'chai-corner' },
  { id: 'd-seekh', name: 'Chicken Seekh Kebab (4 pcs)', price: 260, veg: 'nonveg', restaurantId: 'grill-house' },
  { id: 'd-tikka', name: 'Paneer Tikka (6 pcs)', price: 240, veg: 'veg', restaurantId: 'grill-house' },
  { id: 'd-yard-cheese-burger', name: 'Cheese Burger', price: 119, veg: 'veg', restaurantId: 'burger-yard' },
  { id: 'd-yard-fries', name: 'Classic Fries', price: 89, veg: 'veg', restaurantId: 'burger-yard' },
  { id: 'd-jn-rava-dosa', name: 'Rava Dosa', price: 120, veg: 'veg', restaurantId: 'dosa-junction' },
  { id: 'd-jn-mysore-masala', name: 'Mysore Masala Dosa', price: 130, veg: 'veg', restaurantId: 'dosa-junction' },
  { id: 'd-nw-schezwan', name: 'Schezwan Noodles', price: 160, veg: 'veg', restaurantId: 'noodle-works' },
  { id: 'd-nw-spring-rolls', name: 'Veg Spring Rolls', price: 130, veg: 'veg', restaurantId: 'noodle-works' },
  { id: 'd-cc-cheese-toast', name: 'Cheese Toast', price: 80, veg: 'veg', restaurantId: 'chai-corner' },
  { id: 'd-cc-muffin', name: 'Blueberry Muffin', price: 110, veg: 'veg', restaurantId: 'chai-corner' },
  { id: 'd-gh-malai', name: 'Malai Kebab', price: 270, veg: 'nonveg', restaurantId: 'grill-house' },
  { id: 'd-gh-paneer-tikka', name: 'Paneer Tikka', price: 230, veg: 'veg', restaurantId: 'grill-house' },
];

export const PRODUCTS = [
  { id: 'p-bananas', name: 'Bananas', qty: '6 pcs', price: 45, category: 'Fruits & Veg' },
  { id: 'p-tomatoes', name: 'Tomatoes', qty: '1 kg', price: 38, category: 'Fruits & Veg' },
  { id: 'p-apples', name: 'Apples', qty: '1 kg', price: 160, category: 'Fruits & Veg' },
  { id: 'p-milk', name: 'Toned Milk', qty: '1 L', price: 68, category: 'Dairy' },
  { id: 'p-paneer', name: 'Paneer', qty: '200 g', price: 90, category: 'Dairy' },
  { id: 'p-eggs', name: 'Eggs', qty: '12 pcs', price: 84, category: 'Dairy' },
  { id: 'p-chips', name: 'Potato Chips', qty: '90 g', price: 20, category: 'Snacks' },
  { id: 'p-noodles', name: 'Instant Noodles', qty: '4 pack', price: 56, category: 'Snacks' },
  { id: 'p-cola', name: 'Cola', qty: '750 ml', price: 45, category: 'Beverages' },
  { id: 'p-juice', name: 'Orange Juice', qty: '1 L', price: 110, category: 'Beverages' },
  { id: 'p-bread', name: 'Brown Bread', qty: '400 g', price: 50, category: 'Bakery' },
];

// Price check: 8 common dishes, compared with three anonymised rivals (illustrative sample data).
export const PRICE_CHECK = {
  note: 'Illustrative campus sample. Not live market prices.',
  dishes: [
    { dish: 'Chicken Dum Biryani', ours: 249, rivalA: 265, rivalB: 239, rivalC: 259 },
    { dish: 'Veg Biryani', ours: 199, rivalA: 189, rivalB: 205, rivalC: 195 },
    { dish: 'Margherita Pizza', ours: 219, rivalA: 229, rivalB: 215, rivalC: 225 },
    { dish: 'Classic Veg Burger', ours: 139, rivalA: 149, rivalB: 135, rivalC: 145 },
    { dish: 'Masala Dosa', ours: 110, rivalA: 115, rivalB: 99, rivalC: 109 },
    { dish: 'Veg Hakka Noodles', ours: 160, rivalA: 155, rivalB: 170, rivalC: 158 },
    { dish: 'Masala Chai', ours: 20, rivalA: 15, rivalB: 20, rivalC: 18 },
    { dish: 'Paneer Tikka (6 pcs)', ours: 240, rivalA: 250, rivalB: 235, rivalC: 245 },
  ],
};

// Support issue types. Each resolves in one step with an automatic action.
export const HELP_ISSUES = [
  { id: 'late', title: 'My delivery was late', action: 'Automatic credit when the arrival window is missed.', time: 'Applied at once, no ticket needed', auto: true },
  { id: 'wrong', title: 'Wrong or missing item', action: 'Credit for the missing item, applied to your wallet.', time: 'Usually within 1 hour', auto: true },
  { id: 'refund', title: 'Refund not received', action: 'Refund status is shown on the order page, with the bank reference.', time: 'Banks can take 5–7 working days', auto: false },
  { id: 'payment', title: 'Payment failed or charged twice', action: 'The duplicate charge is reversed automatically.', time: 'Within 24 hours', auto: true },
];

// Subscription and offer rules, stated before the user reaches them.
export const RULES = {
  freeDeliveryAbove: 500,
  deliveryFee: 25,
  groupTargetSaving: 100,
  groupCap: 150,
  lateCreditAmount: 50,
  windowMinutes: 30,
  cutoffHour: 20,
  cutoffMinute: 30,
};
