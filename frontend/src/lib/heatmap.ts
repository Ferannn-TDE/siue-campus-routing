import type { FloydWarshallTrace } from '@/types';

/**
 * Distance matrix after the first `iterations` intermediates have been tried
 * (0 = only direct edges, nodes.length = final all-pairs distances).
 */
export function matrixAt(trace: FloydWarshallTrace, iterations: number): number[][] {
  const matrix = trace.initial.map((row) => row.slice());
  const upto = Math.max(0, Math.min(iterations, trace.updates.length));
  for (let k = 0; k < upto; k++) {
    for (const [i, j, d] of trace.updates[k]) matrix[i][j] = d;
  }
  return matrix;
}

/** Largest finite distance in the final matrix, for a stable colour scale. */
export function maxDistance(trace: FloydWarshallTrace): number {
  let max = 0;
  for (const row of matrixAt(trace, trace.updates.length)) for (const d of row) if (d > max) max = d;
  return max;
}
