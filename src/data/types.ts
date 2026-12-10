// Shared catalogue types. Every page and the server import these through src/data/repository.ts.
// All restaurants, dishes, ratings and prices are fictional and illustrative.

export type Veg = 'veg' | 'nonveg';
export type PriceBand = 1 | 2 | 3; // 1 = ₹, 3 = ₹₹₹

export type Dish = {
  id: string;
  name: string;
  price: number;
  veg: Veg;
  restaurantId: string;
  bestseller?: boolean;
};

export type Restaurant = {
  id: string;
  name: string;
  cuisine: string;        // display string, e.g. "Biryani, Mughlai"
  cuisines: string[];     // split from cuisine, used by filters
  rating: number;         // illustrative, 1 decimal, 0-5
  ratingCount: number;    // illustrative
  etaMinutes: number;     // illustrative delivery time to campus
  priceBand: PriceBand;
  costForTwo: number;     // illustrative, in rupees
  orderCount: number;     // illustrative, for "Most ordered"
  veg: boolean;           // has vegetarian options
  campusPick: boolean;    // shown in Campus Picks
  colors: [string, string];
  offer: string;          // empty string means no offer
  campusIds: string[];    // campuses this restaurant delivers to
};

export type Campus = {
  id: string;
  name: string;
  deliveryPoint: string;
  hostels: string[];
  colors: [string, string];
};

export type Category = { id: string; name: string; href: string; colors: [string, string] };
export type Banner = { id: string; title: string; body: string; href: string; colors: [string, string] };
export type Cafe = {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  ratingCount: number;
  costForTwo: number;
  campusId: string;
  slots: string[];        // 24-hour start times, e.g. "19:30"
  deals: string[];        // pre-book deals shown on the booking card
  colors: [string, string];
};
export type Occasion = { id: string; title: string; body: string; suggestion: string; href: string; colors: [string, string] };
