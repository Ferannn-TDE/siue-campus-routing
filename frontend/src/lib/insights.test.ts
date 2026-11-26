import { describe, expect, it } from 'vitest';
import summary from '../../../docs/results/summary.json';
import { breakEvenQueries, meanDijkstraQueryMs, totalsAt, type ExperimentSummary } from './insights';

const s = summary as ExperimentSummary;

describe('experiment insights', () => {
  it('derives the mean query time from the all-pairs run', () => {
    expect(meanDijkstraQueryMs(s)).toBeCloseTo(s.all_pairs.dijkstra_all_pairs_ms / s.all_pairs.queries, 10);
  });

  it('puts the break-even where both totals are equal', () => {
    const q = breakEvenQueries(s);
    const t = totalsAt(s, q);
    expect(t.dijkstra).toBeCloseTo(t.floydWarshall, 6);
    expect(q).toBeGreaterThan(50);
    expect(q).toBeLessThan(300);
  });

  it('charges nothing for zero queries', () => {
    expect(totalsAt(s, 0)).toEqual({ dijkstra: 0, floydWarshall: 0 });
  });
});
