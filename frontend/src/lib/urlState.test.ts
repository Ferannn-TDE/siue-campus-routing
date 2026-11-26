import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, parseUrlState, serializeUrlState, type UrlState } from './urlState';

const known = new Set(['morris_university_center', 'lovejoy_library', 'peck_hall']);
const isBuilding = (id: string) => known.has(id);

describe('parseUrlState', () => {
  it('reads a full shared link', () => {
    const s = parseUrlState(
      '?from=morris_university_center&to=lovejoy_library&algo=race&wheelchair=1&stairs=1&maxStairs=3&depart=10:45',
      isBuilding,
    );
    expect(s).toEqual({
      from: 'morris_university_center',
      to: 'lovejoy_library',
      algorithm: 'race',
      preferences: { wheelchair_only: true, avoid_stairs: true, max_stairs: 3, departure_time: '10:45' },
    });
  });

  it('falls back to defaults for an empty query', () => {
    expect(parseUrlState('', isBuilding)).toEqual({
      from: null,
      to: null,
      algorithm: 'compare',
      preferences: DEFAULT_PREFERENCES,
    });
  });

  it('drops unknown buildings, bad times, bad numbers and unknown algorithms', () => {
    const s = parseUrlState('?from=nope&to=peck_hall&algo=astar&depart=25:00&maxStairs=-2', isBuilding);
    expect(s.from).toBe('peck_hall'); // a lone "to" becomes the start
    expect(s.to).toBeNull();
    expect(s.algorithm).toBe('compare');
    expect(s.preferences.departure_time).toBe('');
    expect(s.preferences.max_stairs).toBe(999);
  });

  it('refuses the same building as start and end', () => {
    expect(parseUrlState('?from=peck_hall&to=peck_hall', isBuilding).to).toBeNull();
  });
});

describe('serializeUrlState', () => {
  it('omits defaults', () => {
    expect(
      serializeUrlState({ from: null, to: null, algorithm: 'compare', preferences: DEFAULT_PREFERENCES }),
    ).toBe('');
  });

  it('round-trips through parse', () => {
    const state: UrlState = {
      from: 'peck_hall',
      to: 'lovejoy_library',
      algorithm: 'floydWarshall',
      preferences: { wheelchair_only: false, avoid_stairs: true, max_stairs: 4, departure_time: '12:50' },
    };
    const qs = serializeUrlState(state);
    expect(qs).toBe('?from=peck_hall&to=lovejoy_library&algo=floyd-warshall&stairs=1&maxStairs=4&depart=12%3A50');
    expect(parseUrlState(qs, isBuilding)).toEqual(state);
  });

  it('only writes maxStairs when avoiding stairs', () => {
    const qs = serializeUrlState({
      from: null,
      to: null,
      algorithm: 'compare',
      preferences: { ...DEFAULT_PREFERENCES, max_stairs: 2 },
    });
    expect(qs).toBe('');
  });
});
