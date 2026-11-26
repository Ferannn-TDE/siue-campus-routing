import { describe, expect, it } from 'vitest';
import { matrixAt, maxDistance } from './heatmap';
import type { FloydWarshallTrace } from '@/types';

// A -1- B -2- C, no direct A-C edge.
const trace: FloydWarshallTrace = {
  nodes: ['A', 'B', 'C'],
  initial: [
    [0, 1, -1],
    [1, 0, 2],
    [-1, 2, 0],
  ],
  updates: [[], [[0, 2, 3], [2, 0, 3]], []],
};

describe('matrixAt', () => {
  it('replays improvements up to the given iteration', () => {
    expect(matrixAt(trace, 0)[0][2]).toBe(-1);
    expect(matrixAt(trace, 1)[0][2]).toBe(-1);
    expect(matrixAt(trace, 2)[0][2]).toBe(3);
    expect(matrixAt(trace, 99)[2][0]).toBe(3);
  });

  it('does not mutate the trace', () => {
    matrixAt(trace, 3);
    expect(trace.initial[0][2]).toBe(-1);
  });

  it('finds the largest final distance', () => {
    expect(maxDistance(trace)).toBe(3);
  });
});
