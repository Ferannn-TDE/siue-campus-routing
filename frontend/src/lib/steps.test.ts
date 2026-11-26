import { describe, expect, it } from 'vitest';
import { stepState } from './steps';
import type { AlgorithmStep } from '@/types';

const base = { step: 0, message: '', nodesVisited: 0, edgesRelaxed: 0 };

describe('stepState', () => {
  it('returns empty sets with no step', () => {
    const s = stepState(null);
    expect(s.settled.size + s.frontier.size).toBe(0);
    expect(s.current).toBeNull();
  });

  it('splits a Dijkstra step into settled and frontier', () => {
    const step: AlgorithmStep = {
      ...base,
      action: 'visit',
      current: 'B',
      distances: { A: 0, B: 1, C: 3 },
      visited: ['A', 'B'],
      queue: ['C', 'B'], // stale heap entry for B must not count as frontier
    };
    const s = stepState(step);
    expect([...s.settled]).toEqual(['A', 'B']);
    expect([...s.frontier]).toEqual(['C']);
    expect(s.current).toBe('B');
  });

  it('treats reachable nodes as settled for a Floyd-Warshall iteration', () => {
    const step: AlgorithmStep = {
      ...base,
      action: 'iteration',
      iteration: 3,
      current: 'K',
      relaxed: ['C'],
      distances: { A: 0, B: 2, C: 5, D: -1 },
      visited: ['A'],
      queue: [],
    };
    const s = stepState(step);
    expect([...s.settled].sort()).toEqual(['A', 'B', 'C']);
    expect([...s.frontier]).toEqual(['C']);
  });
});
