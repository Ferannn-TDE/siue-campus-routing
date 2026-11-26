import type { ComparisonResponse, PathResponse } from '@/types';
import { checksRatio, totalOps } from './race';

const meters = (m: number) => `${m.toLocaleString('en-US', { maximumFractionDigits: 1 })} m`;
const ms = (t: number) => `${t.toFixed(3)} ms`;
const sentence = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

/** What a screen reader hears when a route request comes back. */
export function routeAnnouncement(result: PathResponse | null, comparison: ComparisonResponse | null): string {
  const r = comparison
    ? comparison.dijkstra.success || !comparison.floydWarshall.success
      ? comparison.dijkstra
      : comparison.floydWarshall
    : result;
  if (!r) return '';
  if (!r.success) return sentence(r.errorMessage || 'No path found');
  const from = r.pathNames[0];
  const to = r.pathNames[r.pathNames.length - 1];
  return `Route found: ${meters(r.totalDistance)}, ${from} to ${to}.`;
}

/**
 * The line shown (and announced) when a race finishes. Both parts come from
 * the real counts and timings of this run.
 */
export function raceSummary(comparison: ComparisonResponse): { headline: string; times: string } | null {
  const d = totalOps(comparison.dijkstra.steps);
  const fw = totalOps(comparison.floydWarshall.steps);
  const fwMore = fw >= d;
  const ratio = fwMore ? checksRatio(fw, d) : checksRatio(d, fw);
  if (!ratio) return null;
  const [more, fewer] = fwMore ? ['Floyd-Warshall', 'Dijkstra'] : ['Dijkstra', 'Floyd-Warshall'];
  return {
    headline: `${more} did ${ratio}× as many checks as ${fewer} for this route.`,
    times:
      `Measured run time: Dijkstra ${ms(comparison.dijkstra.executionTimeMs)}, ` +
      `Floyd-Warshall ${ms(comparison.floydWarshall.executionTimeMs)}.`,
  };
}
