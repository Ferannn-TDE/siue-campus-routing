import type { RoutePreferences } from '@/types';
import type { AlgorithmChoice } from '@/components/AlgorithmSelector';

export interface UrlState {
  from: string | null;
  to: string | null;
  algorithm: AlgorithmChoice;
  preferences: RoutePreferences;
}

export const DEFAULT_PREFERENCES: RoutePreferences = {
  wheelchair_only: false,
  avoid_stairs: false,
  max_stairs: 999,
  departure_time: '',
};

export const DEFAULT_ALGORITHM: AlgorithmChoice = 'compare';

const ALGO_PARAM: Record<AlgorithmChoice, string> = {
  dijkstra: 'dijkstra',
  floydWarshall: 'floyd-warshall',
  compare: 'compare',
  race: 'race',
};
const PARAM_ALGO = Object.fromEntries(Object.entries(ALGO_PARAM).map(([k, v]) => [v, k])) as Record<
  string,
  AlgorithmChoice
>;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Read route state from a query string. Unknown or malformed values fall back
 * to defaults; building IDs are only kept if `isBuilding` accepts them.
 */
export function parseUrlState(search: string, isBuilding: (id: string) => boolean): UrlState {
  const p = new URLSearchParams(search);
  const building = (key: string) => {
    const v = p.get(key);
    return v && isBuilding(v) ? v : null;
  };
  let from = building('from');
  let to = building('to');
  if (from && from === to) to = null;
  if (!from && to) [from, to] = [to, null];

  const maxStairs = Number.parseInt(p.get('maxStairs') ?? '', 10);
  const depart = p.get('depart') ?? '';
  return {
    from,
    to,
    algorithm: PARAM_ALGO[p.get('algo') ?? ''] ?? DEFAULT_ALGORITHM,
    preferences: {
      wheelchair_only: p.get('wheelchair') === '1',
      avoid_stairs: p.get('stairs') === '1',
      max_stairs: Number.isFinite(maxStairs) && maxStairs >= 0 && maxStairs < 999 ? maxStairs : 999,
      departure_time: TIME.test(depart) ? depart : '',
    },
  };
}

/** Query string for the state, omitting anything at its default ('' when all defaults). */
export function serializeUrlState(s: UrlState): string {
  const p = new URLSearchParams();
  if (s.from) p.set('from', s.from);
  if (s.to) p.set('to', s.to);
  if (s.algorithm !== DEFAULT_ALGORITHM) p.set('algo', ALGO_PARAM[s.algorithm]);
  if (s.preferences.wheelchair_only) p.set('wheelchair', '1');
  if (s.preferences.avoid_stairs) p.set('stairs', '1');
  if (s.preferences.avoid_stairs && s.preferences.max_stairs < 999) p.set('maxStairs', String(s.preferences.max_stairs));
  if (s.preferences.departure_time) p.set('depart', s.preferences.departure_time);
  const q = p.toString();
  return q ? `?${q}` : '';
}
