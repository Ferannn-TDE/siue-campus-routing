import type { Metadata } from 'next';
import TopBar from '@/components/TopBar';
import CrossoverChart from '@/components/insights/CrossoverChart';
import summaryJson from '../../../../docs/results/summary.json';
import { breakEvenQueries, meanDijkstraQueryMs, type ExperimentSummary } from '@/lib/insights';

export const metadata: Metadata = {
  title: 'Insights · SIUE Campus Routing',
  description: 'When Dijkstra wins and when Floyd-Warshall wins on the SIUE campus graph.',
};

const summary = summaryJson as ExperimentSummary;

export default function InsightsPage() {
  const { meta, all_pairs: allPairs, routes } = summary;
  const perQuery = meanDijkstraQueryMs(summary);
  const breakEven = Math.round(breakEvenQueries(summary));
  const n = meta.nodes;

  return (
    <div className="min-h-dvh flex flex-col">
      <TopBar />
      <main className="flex-1 bg-surface">
        <article className="max-w-3xl mx-auto px-4 py-10 space-y-10">
          <header className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight">One route, or every route?</h1>
            <p className="text-muted leading-relaxed max-w-[65ch]">
              On this {n}-building graph, one Dijkstra query takes {perQuery.toFixed(3)} ms on average, while
              one Floyd-Warshall run takes {allPairs.floyd_warshall_once_ms.toFixed(1)} ms but answers all{' '}
              {allPairs.queries.toLocaleString()} start/end pairs at once. Dijkstra is the right call for the
              occasional request; once an app needs more than about {breakEven} routes from the same graph,
              computing the full table once with Floyd-Warshall is cheaper.
            </p>
          </header>

          <section className="space-y-3" aria-labelledby="crossover">
            <h2 id="crossover" className="text-lg font-medium">Total time to answer q queries</h2>
            <CrossoverChart summary={summary} />
            <p className="text-xs text-muted">
              Median of {meta.runs} timed runs on {meta.machine}, Python {meta.python}. The Dijkstra line uses the
              mean over all {allPairs.queries.toLocaleString()} pairs ({allPairs.dijkstra_all_pairs_ms.toFixed(1)} ms
              in total). Regenerate with <code>make experiment</code>.
            </p>
          </section>

          <section className="space-y-3" aria-labelledby="routes">
            <h2 id="routes" className="text-lg font-medium">Ten sample routes</h2>
            <div className="overflow-x-auto -mx-4 px-4">
              <table className="w-full min-w-[560px] text-sm tabular">
                <thead className="text-muted text-left">
                  <tr>
                    <th className="font-normal py-1.5">Route</th>
                    <th className="font-normal py-1.5 text-right">Distance</th>
                    <th className="font-normal py-1.5 text-right">Dijkstra</th>
                    <th className="font-normal py-1.5 text-right">Floyd-Warshall</th>
                    <th className="font-normal py-1.5 text-right">Checks (D / FW)</th>
                  </tr>
                </thead>
                <tbody>
                  {routes.map((r) => (
                    <tr key={r.route} className="border-t border-line">
                      <td className="py-1.5 pr-3">{r.route}</td>
                      <td className="py-1.5 text-right">{r.distance_m.toFixed(1)} m</td>
                      <td className="py-1.5 text-right">{r.dijkstra_ms.toFixed(3)} ms</td>
                      <td className="py-1.5 text-right">{r.floyd_warshall_ms.toFixed(3)} ms</td>
                      <td className="py-1.5 text-right">
                        {r.dijkstra_relaxations.toLocaleString()} / {r.floyd_warshall_relaxations.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3 max-w-[65ch]" aria-labelledby="definitions">
            <h2 id="definitions" className="text-lg font-medium">What the counters mean</h2>
            <dl className="space-y-4 text-sm leading-relaxed">
              <div>
                <dt className="font-medium">Relaxation checks</dt>
                <dd className="text-muted">
                  Every time an algorithm compares a candidate distance against the best known one,{' '}
                  <code>dist[u] + w &lt; dist[v]</code>, whether or not the distance improves. Both algorithms
                  count the same way. Floyd-Warshall loops over {n}³ = {(n ** 3).toLocaleString()} (i, k, j)
                  triples, but it skips a triple before comparing when either half of the path is still
                  infinite, so on this graph it makes{' '}
                  {routes[0].floyd_warshall_relaxations.toLocaleString()} checks on every query.
                </dd>
              </div>
              <div>
                <dt className="font-medium">Nodes visited</dt>
                <dd className="text-muted">
                  Nodes an algorithm fully processes. For Dijkstra, the buildings settled before the
                  destination; for Floyd-Warshall, always all {n}, because every building is tried as an
                  intermediate.
                </dd>
              </div>
              <div>
                <dt className="font-medium">Run time</dt>
                <dd className="text-muted">
                  Wall-clock time of the algorithm itself on the server. In the app it includes recording the
                  step trace, so it is higher than the benchmark figures above, which turn recording off.
                </dd>
              </div>
            </dl>
          </section>
        </article>
      </main>
    </div>
  );
}
