import { describe, expect, it } from 'vitest';
import { attrsOf, describePref, parseMood, suggestFood } from './mood';

describe('parseMood', () => {
  it('understands the "not hungry, sweet but light and not sugary" request in Hinglish', () => {
    const p = parseMood('Mujhe zyada bhookh nahi lagi hai, thoda sa meetha bhi khana hai but heavy na ho aur zyada sugary na ho');
    expect(p.hunger).toBe('low');
    expect(p.wantSweet).toBe(true);
    expect(p.maxHeavy).toBe(1);
    expect(p.maxSweet).toBe(1);
  });
  it('understands the Devanagari version', () => {
    const p = parseMood('मुझे ज्यादा भूख नहीं लगी है, मुझे थोड़ा सा मीठा भी खाना है बट आई ऑल्सो वॉन्ट कि वो ज्यादा हैवी ना हो और मैं लाइक ज्यादा शुगरी ना हो');
    expect(p.hunger).toBe('low');
    expect(p.wantSweet).toBe(true);
    expect(p.maxHeavy).toBe(1);
    expect(p.maxSweet).toBe(1);
  });
  it('reads spice, veg, budget, temperature and open requests', () => {
    expect(parseMood('I want something spicy').spice).toBe(3);
    expect(parseMood('not too spicy please').maxSpice).toBe(1);
    expect(parseMood('veg under ₹150').veg).toBe(true);
    expect(parseMood('veg under ₹150').budget).toBe(150);
    expect(parseMood('kuch thanda chahiye').temp).toBe('cold');
    expect(parseMood('pata nahi kya khaun').open).toBe(true);
    expect(parseMood('I am really hungry, full meal').hunger).toBe('high');
  });
  it('lists what it understood', () => {
    expect(describePref(parseMood('spicy and veg'))).toEqual(expect.arrayContaining(['Spicy', 'Veg']));
  });
});

describe('attrsOf', () => {
  it('rates sweets and light food sensibly', () => {
    expect(attrsOf('Gulab Jamun').sweet).toBe(3);
    expect(attrsOf('Fruit Salad').sweet).toBeLessThanOrEqual(1);
    expect(attrsOf('Chicken Biryani').heavy).toBe(3);
    expect(attrsOf('Veg Salad').heavy).toBe(0);
  });
});

describe('suggestFood', () => {
  it('for a light, slightly sweet craving, only returns light, mildly sweet dishes', () => {
    const out = suggestFood('not very hungry, something sweet but light and not too sugary', 'lakeview');
    expect(out.picks.length).toBeGreaterThan(0);
    for (const s of out.picks) { expect(s.attr.sweet).toBeGreaterThan(0); expect(s.attr.sweet).toBeLessThanOrEqual(1); expect(s.attr.heavy).toBeLessThanOrEqual(1); }
  });
  it('spicy requests favour spicy dishes and one dish per restaurant', () => {
    const out = suggestFood('something spicy', 'lakeview');
    expect(out.picks[0].attr.spice).toBeGreaterThanOrEqual(2);
    expect(new Set(out.picks.map((s) => s.r.id)).size).toBe(out.picks.length);
  });
  it('respects veg and budget', () => {
    const out = suggestFood('veg under 150', 'lakeview');
    for (const s of out.picks) { expect(s.dish.veg).toBe('veg'); expect(s.dish.price).toBeLessThanOrEqual(150); }
  });
  it('always gives something for an open request', () => {
    expect(suggestFood('pata nahi kya khaun', 'lakeview').picks.length).toBeGreaterThan(3);
  });
});
