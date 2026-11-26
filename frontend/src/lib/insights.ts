export interface ExperimentRoute {
  route: string;
  distance_m: number;
  hops: number;
  dijkstra_ms: number;
  floyd_warshall_ms: number;
  dijkstra_nodes: number;
  floyd_warshall_nodes: number;
  dijkstra_relaxations: number;
  floyd_warshall_relaxations: number;
}

export interface ExperimentSummary {
  meta: { nodes: number; edges: number; runs: number; python: string; machine: string };
  all_pairs: { queries: number; dijkstra_all_pairs_ms: number; floyd_warshall_once_ms: number };
  routes: ExperimentRoute[];
}

/** Mean time of one Dijkstra query, averaged over every start/end pair. */
export function meanDijkstraQueryMs(s: ExperimentSummary): number {
  return s.all_pairs.dijkstra_all_pairs_ms / s.all_pairs.queries;
}

/** Number of queries after which one Floyd-Warshall run is cheaper than repeated Dijkstra. */
export function breakEvenQueries(s: ExperimentSummary): number {
  return s.all_pairs.floyd_warshall_once_ms / meanDijkstraQueryMs(s);
}

/** Total time to answer q queries with each approach. */
export function totalsAt(s: ExperimentSummary, q: number): { dijkstra: number; floydWarshall: number } {
  return { dijkstra: q * meanDijkstraQueryMs(s), floydWarshall: q > 0 ? s.all_pairs.floyd_warshall_once_ms : 0 };
}
