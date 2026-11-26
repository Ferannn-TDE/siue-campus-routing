import type { AlgorithmStep } from '@/types';

/**
 * Index of the step shown when the shared race clock has reached `ops`
 * relaxation checks: the last step whose cumulative count is <= ops.
 * Steps are ordered and their counts never decrease.
 */
export function stepAtOps(steps: AlgorithmStep[], ops: number): number {
  let lo = 0;
  let hi = steps.length - 1;
  let best = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (steps[mid].edgesRelaxed <= ops) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}

/** Total relaxation checks an algorithm performs (its final step's count). */
export function totalOps(steps: AlgorithmStep[]): number {
  return steps.length ? steps[steps.length - 1].edgesRelaxed : 0;
}

/** Seconds of playback an algorithm needs at `rate` checks per second. */
export function secondsToFinish(steps: AlgorithmStep[], rate: number): number {
  return rate > 0 ? totalOps(steps) / rate : Infinity;
}

/** Speed slider position (0..1) <-> checks per second, on a log scale. */
export const RATE_MIN = 10;
export const RATE_MAX = 50_000;

export function rateFromSlider(t: number): number {
  const v = RATE_MIN * Math.pow(RATE_MAX / RATE_MIN, Math.min(1, Math.max(0, t)));
  return Math.round(v);
}

export function sliderFromRate(rate: number): number {
  return Math.log(rate / RATE_MIN) / Math.log(RATE_MAX / RATE_MIN);
}

/** Checks per second at which `ops` checks take about `seconds` of playback. */
export function rateToFinishIn(ops: number, seconds: number): number {
  if (ops <= 0 || seconds <= 0) return RATE_MIN;
  return Math.min(RATE_MAX, Math.max(RATE_MIN, Math.ceil(ops / seconds)));
}

/**
 * How many times as many checks `more` did as `fewer`, formatted for display:
 * one decimal below 10 (e.g. "3.4"), whole numbers with separators above.
 * Null when there is nothing to compare against.
 */
export function checksRatio(more: number, fewer: number): string | null {
  if (fewer <= 0 || more <= 0) return null;
  const r = more / fewer;
  return r < 10 ? r.toFixed(1) : Math.round(r).toLocaleString('en-US');
}
