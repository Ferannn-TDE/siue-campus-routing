import { describe, expect, it } from 'vitest';
import {
  RATE_MAX,
  RATE_MIN,
  checksRatio,
  rateFromSlider,
  rateToFinishIn,
  secondsToFinish,
  sliderFromRate,
  stepAtOps,
  totalOps,
} from './race';
import type { AlgorithmStep } from '@/types';

const step = (edgesRelaxed: number): AlgorithmStep => ({
  step: 0,
  action: 'visit',
  current: 'A',
  distances: {},
  visited: [],
  queue: [],
  message: '',
  nodesVisited: 0,
  edgesRelaxed,
});

const steps = [0, 0, 2, 3, 3, 7].map(step);

describe('stepAtOps', () => {
  it('shows the last step the clock has reached', () => {
    expect(stepAtOps(steps, 0)).toBe(1);
    expect(stepAtOps(steps, 2.5)).toBe(2);
    expect(stepAtOps(steps, 3)).toBe(4);
    expect(stepAtOps(steps, 6.99)).toBe(4);
    expect(stepAtOps(steps, 7)).toBe(5);
    expect(stepAtOps(steps, 1e9)).toBe(5);
  });
});

describe('race timing', () => {
  it('finishes after total checks / rate seconds', () => {
    expect(totalOps(steps)).toBe(7);
    expect(secondsToFinish(steps, 7)).toBe(1);
    // Floyd-Warshall's 98,494 checks vs Dijkstra's 60 at the same rate
    expect(secondsToFinish([step(98_494)], 10_000) / secondsToFinish([step(60)], 10_000)).toBeCloseTo(1641.6, 1);
  });

  it('maps the speed slider on a log scale and back', () => {
    expect(rateFromSlider(0)).toBe(10);
    expect(rateFromSlider(1)).toBe(50_000);
    expect(rateFromSlider(sliderFromRate(1000))).toBe(1000);
  });
});

describe('rateToFinishIn', () => {
  it('derives the rate from the real check count', () => {
    expect(rateToFinishIn(98_494, 10)).toBe(9_850);
    expect(98_494 / rateToFinishIn(98_494, 10)).toBeLessThanOrEqual(10);
  });

  it('stays within the slider range', () => {
    expect(rateToFinishIn(5, 10)).toBe(RATE_MIN);
    expect(rateToFinishIn(10_000_000, 10)).toBe(RATE_MAX);
    expect(rateToFinishIn(0, 10)).toBe(RATE_MIN);
  });
});

describe('checksRatio', () => {
  it('rounds large ratios to whole numbers with separators', () => {
    expect(checksRatio(98_494, 49)).toBe('2,010');
  });

  it('keeps one decimal for small ratios', () => {
    expect(checksRatio(170, 50)).toBe('3.4');
  });

  it('returns null when a count is zero', () => {
    expect(checksRatio(100, 0)).toBeNull();
    expect(checksRatio(0, 10)).toBeNull();
  });
});
