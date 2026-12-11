// Fictional campus content: campuses, category tiles, banners, Dineout cafés and occasions.
// Everything here is illustrative. No real venue, brand or photo is used.
import type { Banner, Campus, Cafe, Category, Occasion } from './types';

export const CAMPUSES: Campus[] = [
  { id: 'lakeview', name: 'Lakeview Campus', deliveryPoint: 'Campus Gate 2', hostels: ['Hostel A', 'Hostel B', 'Hostel C'], colors: ['#15AABF', '#1864AB'] },
  { id: 'harbor-ridge', name: 'Harbor Ridge Campus', deliveryPoint: 'Main Gate', hostels: ['Ridge House', 'Harbor Hall', 'Pine Block'], colors: ['#63E6BE', '#087F5B'] },
  { id: 'maple-hill', name: 'Maple Hill Campus', deliveryPoint: 'North Gate', hostels: ['Maple 1', 'Maple 2', 'Hill Court'], colors: ['#FFD43B', '#E67700'] },
  { id: 'riverbank', name: 'Riverbank Campus', deliveryPoint: 'Boat House Gate', hostels: ['River Block A', 'River Block B', 'Willow Hall'], colors: ['#B197FC', '#5F3DC4'] },
];

export const CATEGORIES: Category[] = [
  { id: 'north-indian', name: 'North Indian', href: '/discover?cuisine=North%20Indian', colors: ['#F59F00', '#E8590C'] },
  { id: 'south-indian', name: 'South Indian', href: '/discover?cuisine=South%20Indian', colors: ['#FCC419', '#A0522D'] },
  { id: 'biryani', name: 'Biryani', href: '/discover?cuisine=Biryani', colors: ['#F76707', '#862E9C'] },
  { id: 'chinese', name: 'Chinese', href: '/discover?cuisine=Chinese', colors: ['#E03131', '#862E2E'] },
  { id: 'pizza', name: 'Pizza', href: '/discover?cuisine=Pizza', colors: ['#FFB400', '#D9480F'] },
  { id: 'burgers', name: 'Burgers', href: '/discover?cuisine=Burgers', colors: ['#94D82D', '#2B8A3E'] },
  { id: 'desserts', name: 'Desserts', href: '/discover?cuisine=Desserts', colors: ['#FF8787', '#C2255C'] },
  { id: 'campus-essentials', name: 'Campus Essentials', href: '/discover?cost=under300&picks=1', colors: ['#A97C50', '#5D4037'] },
];

export const BANNERS: Banner[] = [
  { id: 'group-dinner', title: 'Order together. Save together.', body: 'Groups of 3 or more save up to 10%, with an 8:30 pm cut-off shown up front.', href: '/group', colors: ['#FC8019', '#E26B0A'] },
  { id: 'arrival-window', title: 'Arrives in a window, or ₹50 back', body: 'If we miss your arrival window, the credit goes to your wallet automatically.', href: '/track', colors: ['#15AABF', '#1864AB'] },
  { id: 'exam-week', title: 'Exam week? Order smarter', body: 'Late-night group orders show their saving before you pay.', href: '/occasions', colors: ['#B197FC', '#5F3DC4'] },
  { id: 'dineout', title: 'Book a table at a campus café', body: 'Pre-book deals, and the booking fee is waived for students.', href: '/dineout', colors: ['#63E6BE', '#087F5B'] },
];

export const CAFES: Cafe[] = [
  { id: 'lantern-cafe', name: 'Lantern Café', cuisine: 'Café, Snacks', rating: 4.4, ratingCount: 320, costForTwo: 500, campusId: 'lakeview', slots: ['12:00', '13:00', '19:00', '20:00', '21:00'], deals: ['Free dessert for 4 or more guests', '10% off before 7 pm'], colors: ['#F59F00', '#E8590C'] },
  { id: 'blue-kettle', name: 'Blue Kettle Tea House', cuisine: 'Tea, Snacks', rating: 4.6, ratingCount: 510, costForTwo: 300, campusId: 'lakeview', slots: ['11:00', '16:00', '17:00', '18:00'], deals: ['Chai at ₹20 for pre-booked tables', 'Free refill on filter coffee'], colors: ['#74C0FC', '#1971C2'] },
  { id: 'harvest-table', name: 'Harvest Table', cuisine: 'Continental, Salads', rating: 4.3, ratingCount: 240, costForTwo: 700, campusId: 'harbor-ridge', slots: ['12:30', '13:30', '19:30', '20:30'], deals: ['Dessert on the house for birthdays', '15% off salads at lunch'], colors: ['#94D82D', '#2B8A3E'] },
  { id: 'ember-grill', name: 'Ember Grill House', cuisine: 'BBQ, Kebabs', rating: 4.2, ratingCount: 180, costForTwo: 800, campusId: 'maple-hill', slots: ['13:00', '19:00', '20:00', '21:00'], deals: ['Free starter for groups of 4', '₹100 off on pre-booked tables of 6'], colors: ['#E03131', '#862E2E'] },
  { id: 'paper-lantern-cafe', name: 'Paper Lantern Café', cuisine: 'Desserts, Bakery', rating: 4.7, ratingCount: 410, costForTwo: 400, campusId: 'riverbank', slots: ['11:30', '15:00', '16:00', '17:30'], deals: ['Buy one cake slice, get a coffee', 'Study table with free Wi-Fi from 3 pm'], colors: ['#FF8787', '#C2255C'] },
  { id: 'spice-corner', name: 'Spice Corner Dhaba', cuisine: 'North Indian, Thali', rating: 4.1, ratingCount: 630, costForTwo: 350, campusId: 'harbor-ridge', slots: ['12:00', '13:00', '20:00', '21:00'], deals: ['Thali for two at a fixed price', 'Free papad for pre-booked tables'], colors: ['#FCC419', '#A0522D'] },
  { id: 'moon-roast', name: 'Moon Roast Coffee Bar', cuisine: 'Coffee, Bakery', rating: 4.5, ratingCount: 390, costForTwo: 450, campusId: 'lakeview', slots: ['10:30', '15:30', '17:00', '18:30'], deals: ['Free cookie with any two coffees', 'Study hour: unlimited filter coffee'], colors: ['#A0522D', '#5C3317'] },
  { id: 'tandoor-tales', name: 'Tandoor Tales', cuisine: 'North Indian, Kebabs', rating: 4.2, ratingCount: 560, costForTwo: 650, campusId: 'harbor-ridge', slots: ['12:30', '19:30', '20:30', '21:30'], deals: ['Free mint lassi for 3 or more guests', '10% off on pre-booked platters'], colors: ['#FA5252', '#C92A2A'] },
  { id: 'dosa-district', name: 'Dosa District', cuisine: 'South Indian, Breakfast', rating: 4.6, ratingCount: 720, costForTwo: 300, campusId: 'maple-hill', slots: ['08:00', '09:00', '12:30', '19:00'], deals: ['Filter coffee on the house with a pre-booked table', 'Free extra chutney trio'], colors: ['#FFD43B', '#E67700'] },
  { id: 'wok-this-way', name: 'Wok This Way', cuisine: 'Asian, Noodles', rating: 4.3, ratingCount: 340, costForTwo: 550, campusId: 'riverbank', slots: ['12:00', '13:00', '19:00', '20:30'], deals: ['Free spring rolls for groups of 4', '₹75 off on pre-booked tables'], colors: ['#51CF66', '#2B8A3E'] },
  { id: 'chaat-gali', name: 'Chaat Gali Social', cuisine: 'Chaat, Street Food', rating: 4.4, ratingCount: 880, costForTwo: 250, campusId: 'lakeview', slots: ['16:00', '17:00', '18:00', '19:00'], deals: ['Free golgappa round for the table', 'Combo platter at a fixed price'], colors: ['#FF922B', '#D9480F'] },
  { id: 'green-leaf', name: 'Green Leaf Bowl Bar', cuisine: 'Healthy, Salads', rating: 4.5, ratingCount: 270, costForTwo: 600, campusId: 'riverbank', slots: ['12:00', '13:00', '19:00', '20:00'], deals: ['Free smoothie shot with any bowl', '10% off for pre-booked groups'], colors: ['#69DB7C', '#2B8A3E'] },
];

export const OCCASIONS: Occasion[] = [
  { id: 'exam-week', title: 'Exam week', body: 'Late-night study fuel. Group up and share one budget.', suggestion: 'A group order for four, with the saving shown first.', href: '/group', colors: ['#B197FC', '#5F3DC4'] },
  { id: 'birthday', title: 'Hostel birthday', body: 'Treats for the whole floor, with a cake from a campus-friendly bakery.', suggestion: 'Desserts for a group of six.', href: '/discover?cuisine=Desserts', colors: ['#FF8787', '#C2255C'] },
  { id: 'fest-night', title: 'Fest night', body: 'Burgers and fries after the show. Split the bill across the group.', suggestion: 'A group order with a shared budget.', href: '/discover?cuisine=Burgers', colors: ['#FFD43B', '#E67700'] },
  { id: 'group-dinner', title: 'Hostel group dinner', body: 'One dinner, one cut-off, one arrival window for everyone.', suggestion: 'Start a group order before 8:30 pm.', href: '/group', colors: ['#FC8019', '#E26B0A'] },
];
