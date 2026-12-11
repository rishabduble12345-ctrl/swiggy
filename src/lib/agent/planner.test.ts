import { describe, expect, it } from 'vitest';
import { CAFES, listRestaurantsFor } from '../../data/repository';
import { dayKey } from '../pass';
import { planRequest } from './planner';
import { baseContext, sampleRestaurantAndDish } from './fixtures';

const names = (text: string, ctx = baseContext()) => planRequest(text, ctx).calls.map((c) => c.name);

describe('rule planner (English)', () => {
  it('searches by cuisine', () => {
    const p = planRequest('find me some biryani', baseContext());
    expect(p.calls).toEqual([{ name: 'search_restaurants', input: { cuisine: 'Biryani' } }]);
  });
  it('shows a menu for a named restaurant', () => {
    const { r } = sampleRestaurantAndDish();
    expect(names(`show the menu of ${r.name}`)).toEqual(['get_menu']);
  });
  it('adds a dish with a quantity to the cart', () => {
    const { d } = sampleRestaurantAndDish();
    const p = planRequest(`add 2 ${d.name}`, baseContext());
    expect(p.calls[0].name).toBe('build_cart');
    expect(p.calls[0].input).toEqual({ restaurantId: d.restaurantId, items: [{ dishId: d.id, qty: 2 }] });
  });
  it('applies a campus code', () => {
    expect(planRequest('use code CAMPUS10 please', baseContext()).calls).toEqual([{ name: 'apply_coupon', input: { code: 'CAMPUS10' } }]);
  });
  it('tracks an order and checks arrival', () => {
    expect(names('where is my order')).toEqual(['track_order']);
    expect(names('was my order late?')).toEqual(['check_arrival_window']);
  });
  it('files a claim for a wrong item and a payment problem', () => {
    expect(planRequest('an item was missing, I want a refund', baseContext()).calls[0]).toEqual({ name: 'file_compensation_claim', input: { issue: 'wrong' } });
    expect(planRequest('I was charged twice', baseContext()).calls[0]).toEqual({ name: 'file_compensation_claim', input: { issue: 'payment' } });
  });
  it('books a café table with time, guests and date', () => {
    const cafe = CAFES[0];
    const p = planRequest(`book a table at ${cafe.name} at 7 pm for 3 people tomorrow`, baseContext());
    expect(p.calls).toHaveLength(1);
    expect(p.calls[0].name).toBe('book_table');
    expect(p.calls[0].input).toEqual({ cafeId: cafe.id, dateKey: dayKey(new Date(2026, 11, 11)), time: '19:00', guests: 3 });
  });
  it('asks for the café and the time when they are missing', () => {
    expect(planRequest('book a table', baseContext()).ask).toMatch(/Which café/);
    expect(planRequest(`book a table at ${CAFES[0].name}`, baseContext()).ask).toMatch(/What time/);
  });
  it('computes a group saving from a party size and price', () => {
    expect(planRequest('how much would I save for 4 people on ₹800?', baseContext()).calls[0]).toEqual({ name: 'compute_group_saving', input: { people: 4, subtotal: 800 } });
  });
  it('asks which restaurant a group order is for', () => {
    expect(planRequest('start a group order', baseContext()).ask).toMatch(/Which restaurant/);
  });
  it('starts a group order at a named campus restaurant', () => {
    const { r } = sampleRestaurantAndDish();
    expect(planRequest(`start a group order at ${r.name}`, baseContext()).calls[0]).toEqual({ name: 'create_group_order', input: { restaurantId: r.id, host: 'Asha' } });
  });
  it('compares prices, opens the survey, and suggests cook-or-order', () => {
    expect(names('how do your prices compare with rivals')).toEqual(['run_price_check']);
    expect(names('open the survey')).toEqual(['open_validation_survey']);
    expect(names('I have no idea what to eat, something sweet but light')).toEqual(['suggest_food']);
    expect(names('मुझे कुछ मीठा खाने का मन है')).toEqual(['suggest_food']);
    expect(names('I want to talk to a human')).toEqual(['talk_to_person']);
    expect(names('मुझे किसी से बात करनी है')).toEqual(['talk_to_person']);
    expect(names('connect me to customer support')).toEqual(['talk_to_person']);
    expect(names('should I cook or order for 3 people')).toEqual(['suggest_cook_or_order']);
  });
  it('places an order only when the cart is not being changed in the same message', () => {
    expect(names('place my order')).toEqual(['place_order']);
  });
  it('gives help for a greeting and nothing for unknown text', () => {
    expect(planRequest('hello', baseContext()).help).toBe(true);
    expect(planRequest('xyzzy', baseContext()).calls).toEqual([]);
  });
});

describe('rule planner (Hindi)', () => {
  it('replies in Hindi when the message is in Devanagari', () => {
    expect(planRequest('बिरयानी खोजो', baseContext()).lang).toBe('hi');
    expect(planRequest('find biryani', baseContext()).lang).toBe('en');
  });
  it('searches for biryani', () => {
    expect(names('बिरयानी ढूंढो')).toEqual(['search_restaurants']);
  });
  it('books a café table from a Hindi request that names the café in English', () => {
    expect(names(`${CAFES[0].name} में 7 बजे टेबल बुक करो`)).toEqual(['book_table']);
  });
  it('checks an order status and files a refund claim', () => {
    expect(names('मेरा ऑर्डर कहाँ है')).toEqual(['track_order']);
    expect(names('रिफंड चाहिए')).toEqual(['file_compensation_claim']);
  });
  it('explains cook-or-order in Hindi', () => {
    expect(names('खाना बनाऊं या ऑर्डर करूं')).toEqual(['suggest_cook_or_order']);
  });
  it('uses the campus list for restaurants', () => {
    expect(listRestaurantsFor('lakeview').length).toBeGreaterThan(0);
  });
});

describe('Hindi cuisine words', () => {
  it('maps बिरयानी to the Biryani cuisine', () => {
    expect(planRequest('बिरयानी ढूंढो', baseContext()).calls[0]).toEqual({ name: 'search_restaurants', input: { cuisine: 'Biryani' } });
  });
});
