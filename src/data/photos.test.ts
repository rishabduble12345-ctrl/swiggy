import { describe, expect, it } from 'vitest';
import { DISHES, RESTAURANTS } from './repository';
import { imageUrl, illustrationUrl } from './images';
import { PHOTO_CREDITS, photoKeyForDish, photoPath } from './photos';

describe('photos', () => {
  it('matches a dish to a photo only when that photo is bundled', () => {
    const key = photoKeyForDish('Chicken Dum Biryani', 'Biryani, Mughlai');
    expect(key === null || key in PHOTO_CREDITS).toBe(true);
    expect(photoKeyForDish('Xyzzy', 'Unknown cuisine')).toBeNull();
  });

  it('every credited photo has an author and a licence', () => {
    for (const [key, c] of Object.entries(PHOTO_CREDITS)) {
      expect(c.author, key).toBeTruthy();
      expect(c.license, key).toMatch(/CC|Public/i);
      expect(c.source, key).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    }
  });

  it('imageUrl returns a photo or the drawn illustration, never an external URL', () => {
    const photoPaths = new Set(Object.keys(PHOTO_CREDITS).map(photoPath));
    for (const r of RESTAURANTS) {
      const u = imageUrl('restaurants', r.id);
      expect(u === illustrationUrl('restaurants', r.id) || photoPaths.has(u)).toBe(true);
    }
    for (const d of DISHES.slice(0, 50)) expect(imageUrl('dishes', d.id)).toMatch(/^\/images\//);
  });
});
