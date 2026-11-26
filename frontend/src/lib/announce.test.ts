import { describe, expect, it } from 'vitest';
import { raceSummary, routeAnnouncement } from './announce';
import type { AlgorithmStep, ComparisonResponse, PathResponse } from '@/types';

const steps = (...counts: number[]) => counts.map((edgesRelaxed) => ({ edgesRelaxed }) as AlgorithmStep);

const path = (over: Partial<PathResponse> = {}): PathResponse => ({
  algorithm: 'dijkstra',
  path: ['physics_observatory', 'peck_hall', 'lovejoy_library'],
  pathNames: ['Physics Observatory', 'Peck Hall', 'Lovejoy Library'],
  totalDistance: 2668,
  routeCost: 2668,
  executionTimeMs: 0.274,
  nodesVisited: 14,
  edgesRelaxed: 49,
  success: true,
  errorMessage: '',
  steps: steps(10, 49),
  ...over,
});

const failed = (msg: string) => path({ success: false, path: [], pathNames: [], errorMessage: msg, steps: [] });

const comparison = (d: PathResponse, fw: PathResponse) => ({ dijkstra: d, floydWarshall: fw }) as ComparisonResponse;

describe('routeAnnouncement', () => {
  it('names the distance and both ends', () => {
    expect(routeAnnouncement(path(), null)).toBe('Route found: 2,668 m, Physics Observatory to Lovejoy Library.');
  });

  it('keeps one decimal for short routes', () => {
    expect(routeAnnouncement(path({ totalDistance: 205.83 }), null)).toBe(
      'Route found: 205.8 m, Physics Observatory to Lovejoy Library.',
    );
  });

  it("reads the server's reason when there is no path", () => {
    expect(routeAnnouncement(failed('No wheelchair-accessible path between these buildings'), null)).toBe(
      'No wheelchair-accessible path between these buildings.',
    );
    expect(routeAnnouncement(failed(''), null)).toBe('No path found.');
  });

  it('uses the shared route for a comparison', () => {
    expect(routeAnnouncement(null, comparison(path(), path({ algorithm: 'floyd_warshall' })))).toBe(
      'Route found: 2,668 m, Physics Observatory to Lovejoy Library.',
    );
    expect(routeAnnouncement(null, comparison(failed('No path found'), failed('No path found')))).toBe(
      'No path found.',
    );
  });

  it('is silent with nothing to report', () => {
    expect(routeAnnouncement(null, null)).toBe('');
  });
});

describe('raceSummary', () => {
  it('states the check ratio and both measured times', () => {
    const s = raceSummary(
      comparison(path({ steps: steps(20, 49) }), path({ steps: steps(50_000, 98_494), executionTimeMs: 10.6934 })),
    );
    expect(s).toEqual({
      headline: 'Floyd-Warshall did 2,010× as many checks as Dijkstra for this route.',
      times: 'Measured run time: Dijkstra 0.274 ms, Floyd-Warshall 10.693 ms.',
    });
  });

  it('is null when there is nothing to compare', () => {
    expect(raceSummary(comparison(failed('No path found'), failed('No path found')))).toBeNull();
  });
});
