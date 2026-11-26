import type { AlgorithmStep } from '@/types';

export interface StepState {
  settled: Set<string>;
  frontier: Set<string>;
  current: string | null;
}

export const EMPTY_STEP_STATE: StepState = { settled: new Set(), frontier: new Set(), current: null };

/**
 * Node states shown on the map for one algorithm step.
 *
 * Dijkstra: settled = nodes popped from the priority queue; frontier = nodes
 * still waiting in it.
 * Floyd-Warshall: settled = nodes already reachable from the start in the
 * current distance row; frontier = nodes whose distance improved this round.
 */
export function stepState(step: AlgorithmStep | null): StepState {
  if (!step) return EMPTY_STEP_STATE;

  if (step.iteration !== undefined) {
    const settled = new Set(
      Object.entries(step.distances)
        .filter(([, d]) => d >= 0)
        .map(([id]) => id),
    );
    const frontier = new Set(step.relaxed ?? []);
    return { settled, frontier, current: step.current ?? null };
  }

  const settled = new Set(step.visited);
  const frontier = new Set(step.queue.filter((id) => !settled.has(id)));
  return { settled, frontier, current: step.current ?? null };
}
