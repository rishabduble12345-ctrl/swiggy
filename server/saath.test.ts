import { beforeEach, describe, expect, it } from 'vitest';
import { listRestaurantsFor, DISHES } from '../src/data/repository';
import * as S from './saath';

beforeEach(() => S.resetForTests());
const r = listRestaurantsFor('lakeview')[0];
const dish = DISHES.find((d) => d.restaurantId === r.id)!;

describe('saath', () => {
  it('shares only a nickname, never a name or token', () => {
    const { signal, alias } = S.createSignal({ campusId: 'lakeview', restaurantId: r.id, dishIds: [dish.id, 'bogus'] });
    expect(signal.alias).toBe(alias);
    expect(alias).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+ \d\d$/);
    expect(signal.dishes.map((d) => d.id)).toEqual([dish.id]);
    expect(JSON.stringify(signal)).not.toMatch(/hostMemberId/);
  });
  it('rejects unknown campus or a restaurant that does not deliver there', () => {
    expect(() => S.createSignal({ campusId: 'nowhere', restaurantId: r.id })).toThrow();
    expect(() => S.createSignal({ campusId: 'lakeview', restaurantId: 'nope' })).toThrow();
  });
  it('lists by campus and restaurant, newest first, and expires', () => {
    S.createSignal({ campusId: 'lakeview', restaurantId: r.id }, 1000);
    expect(S.listSignals('lakeview', r.id, 2000)).toHaveLength(1);
    expect(S.listSignals('maple-hill', undefined, 2000)).toHaveLength(0);
    expect(S.listSignals('lakeview', 'other', 2000)).toHaveLength(0);
    expect(S.listSignals('lakeview', r.id, 1000 + S.TTL_MS + 1)).toHaveLength(0);
  });
  it('joining gives the neighbour a different nickname and counts them', () => {
    const { signal } = S.createSignal({ campusId: 'lakeview', restaurantId: r.id });
    const j = S.joinSignal(signal.id);
    expect(j.groupId).toBe(signal.groupId);
    expect(S.listSignals('lakeview')[0].joined).toBe(1);
    expect(() => S.joinSignal('gone')).toThrow(/expired/);
  });
  it('only the owner can cancel', () => {
    const { signal, memberId } = S.createSignal({ campusId: 'lakeview', restaurantId: r.id });
    expect(() => S.cancelSignal(signal.id, 'wrong')).toThrow();
    S.cancelSignal(signal.id, memberId);
    expect(S.listSignals('lakeview')).toHaveLength(0);
  });
});
