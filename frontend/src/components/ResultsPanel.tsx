'use client';

import React from 'react';
import { Accessibility, AlertTriangle, ArrowUpDown, Footprints, Users } from 'lucide-react';
import type { AccessibilityInfo, ComparisonResponse, PathResponse, RoutePreferences } from '@/types';

interface ResultsPanelProps {
  result: PathResponse | null;
  comparison: ComparisonResponse | null;
  accessibilityData: Record<string, AccessibilityInfo>;
  preferences: RoutePreferences;
}

export default function ResultsPanel({ result, comparison, accessibilityData, preferences }: ResultsPanelProps) {
  if (comparison) {
    return <ComparisonView comparison={comparison} accessibilityData={accessibilityData} preferences={preferences} />;
  }
  if (result) {
    return <SingleView result={result} accessibilityData={accessibilityData} preferences={preferences} />;
  }
  return null;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const fmtMeters = (m: number) => `${m.toLocaleString(undefined, { maximumFractionDigits: 1 })} m`;
const fmtMs = (ms: number) => `${ms.toFixed(3)} ms`;

function minStairs(info: AccessibilityInfo) {
  return Math.min(...(info.entrances ?? []).map((e) => e.stairs_count ?? 0), Infinity) || 0;
}

function routeAccessibility(path: string[], data: Record<string, AccessibilityInfo>) {
  const infos = path.map((id) => data[id]).filter(Boolean);
  if (infos.length === 0) return null;
  return {
    rating: Math.round(infos.reduce((s, i) => s + i.accessibility_rating, 0) / infos.length),
    stairs: infos.reduce((s, i) => s + minStairs(i), 0),
    elevator: infos.some((i) => i.elevators?.count > 0),
    problems: infos.filter((i) => !i.wheelchair_accessible).map((i) => i.building_name),
  };
}

function crowdLabel(mult: number) {
  if (mult >= 1.7) return 'Very busy';
  if (mult >= 1.4) return 'Busy';
  if (mult >= 1.1) return 'Moderate';
  return 'Quiet';
}

function activePreferences(p: RoutePreferences): string[] {
  return [
    p.wheelchair_only && 'Wheelchair accessible only',
    p.avoid_stairs && `Minimise stairs${p.max_stairs < 999 ? ` (max ${p.max_stairs})` : ''}`,
    p.departure_time && `Leaving at ${p.departure_time}`,
  ].filter((x): x is string => Boolean(x));
}

// ── Building blocks ──────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="py-4 border-t border-line first:border-t-0 first:pt-0">
      <h3 className="text-sm font-medium mb-2">{title}</h3>
      {children}
    </section>
  );
}

function NoPath({ message, preferences }: { message: string; preferences: RoutePreferences }) {
  const prefs = activePreferences(preferences);
  return (
    <div role="status" className="rounded-lg border border-line bg-paper p-4">
      <p className="font-medium">No route found</p>
      <p className="text-sm text-muted mt-1">{message}</p>
      {prefs.length > 0 && (
        <p className="text-sm text-muted mt-2">
          Active preferences: {prefs.join(', ').toLowerCase()}. Try relaxing one of them.
        </p>
      )}
    </div>
  );
}

function Distance({ result }: { result: PathResponse }) {
  const costChanged = result.preferencesApplied && Math.abs(result.routeCost - result.totalDistance) >= 0.05;
  return (
    <div>
      <p className="text-3xl font-semibold tracking-tight tabular">{fmtMeters(result.totalDistance)}</p>
      <p className="text-sm text-muted">
        Walking distance, {result.path.length - 1} {result.path.length === 2 ? 'segment' : 'segments'}
      </p>
      {costChanged && (
        <p className="text-xs text-muted mt-2 leading-relaxed">
          Your preferences raised the route cost to <span className="tabular">{result.routeCost.toFixed(1)}</span>.
          The algorithm minimised that cost; the distance above is the real walk.
        </p>
      )}
    </div>
  );
}

function Conditions({
  path,
  data,
  crowd,
  preferences,
}: {
  path: string[];
  data: Record<string, AccessibilityInfo>;
  crowd: number;
  preferences: RoutePreferences;
}) {
  const access = routeAccessibility(path, data);
  return (
    <ul className="space-y-1.5 text-sm">
      {access && (
        <li className="flex gap-2">
          <Accessibility size={16} className="text-muted shrink-0 mt-0.5" aria-hidden />
          <span>
            Accessibility {access.rating}/10, {access.stairs} entrance stairs,{' '}
            {access.elevator ? 'elevator available' : 'no elevator'}
          </span>
        </li>
      )}
      {access?.problems.map((name) => (
        <li key={name} className="flex gap-2">
          <AlertTriangle size={16} className="text-frontier shrink-0 mt-0.5" aria-hidden />
          <span>{name} is not wheelchair accessible</span>
        </li>
      ))}
      {preferences.departure_time && (
        <li className="flex gap-2">
          <Users size={16} className="text-muted shrink-0 mt-0.5" aria-hidden />
          <span>
            {crowdLabel(crowd)} at {preferences.departure_time}, crowd multiplier ×{crowd.toFixed(1)}
          </span>
        </li>
      )}
    </ul>
  );
}

function Stops({ result, data }: { result: PathResponse; data: Record<string, AccessibilityInfo> }) {
  return (
    <ol className="space-y-1">
      {result.pathNames.map((name, i) => {
        const info = data[result.path[i]];
        const stairs = info ? minStairs(info) : 0;
        const marker =
          i === 0
            ? 'rounded-full bg-ink'
            : i === result.pathNames.length - 1
              ? 'rounded-sm bg-route'
              : 'rounded-full border-2 border-route bg-surface';
        return (
          <li key={result.path[i]} className="flex items-center gap-2.5 text-sm">
            <span aria-hidden className={`w-2.5 h-2.5 shrink-0 ${marker}`} />
            <span className="flex-1 truncate">{name}</span>
            {stairs > 0 && (
              <span className="text-xs text-muted flex items-center gap-1">
                <Footprints size={12} aria-hidden />
                {stairs}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-sm font-medium tabular">{value}</dd>
    </div>
  );
}

// ── Views ────────────────────────────────────────────────────────────────────

function SingleView({
  result,
  accessibilityData,
  preferences,
}: {
  result: PathResponse;
  accessibilityData: Record<string, AccessibilityInfo>;
  preferences: RoutePreferences;
}) {
  if (!result.success) return <NoPath message={result.errorMessage} preferences={preferences} />;

  return (
    <div>
      <Section title={result.algorithm}>
        <Distance result={result} />
        <dl className="grid grid-cols-3 gap-2 mt-4">
          <Metric label="Run time" value={fmtMs(result.executionTimeMs)} />
          <Metric label="Nodes visited" value={result.nodesVisited.toLocaleString()} />
          <Metric label="Relaxation checks" value={result.edgesRelaxed.toLocaleString()} />
        </dl>
      </Section>
      <Section title="Along the way">
        <Conditions
          path={result.path}
          data={accessibilityData}
          crowd={result.crowdMultiplier ?? 1}
          preferences={preferences}
        />
      </Section>
      <Section title="Stops">
        <Stops result={result} data={accessibilityData} />
      </Section>
    </div>
  );
}

function Bars({
  rows,
  format,
}: {
  rows: { label: string; value: number }[];
  format: (v: number) => string;
}) {
  const max = Math.max(...rows.map((r) => r.value), Number.EPSILON);
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="flex justify-between text-sm">
            <span>{r.label}</span>
            <span className="tabular">{format(r.value)}</span>
          </div>
          <div className="h-1.5 mt-1 rounded-full bg-paper overflow-hidden">
            <div className="h-full bg-ink rounded-full" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function ComparisonView({
  comparison,
  accessibilityData,
  preferences,
}: {
  comparison: ComparisonResponse;
  accessibilityData: Record<string, AccessibilityInfo>;
  preferences: RoutePreferences;
}) {
  const { dijkstra: d, floydWarshall: fw } = comparison;
  if (!d.success && !fw.success) return <NoPath message={d.errorMessage} preferences={preferences} />;

  return (
    <div>
      <Section title="Route">
        <Distance result={d} />
        <p className="text-xs text-muted mt-2">
          {comparison.summary.allPathsEqual
            ? 'Both algorithms found a route of the same cost.'
            : 'The algorithms disagree on the route cost.'}
        </p>
      </Section>
      <Section title="Run time">
        <Bars
          rows={[
            { label: 'Dijkstra', value: d.executionTimeMs },
            { label: 'Floyd-Warshall', value: fw.executionTimeMs },
          ]}
          format={fmtMs}
        />
      </Section>
      <Section title="Work done">
        <Bars
          rows={[
            { label: 'Dijkstra', value: d.edgesRelaxed },
            { label: 'Floyd-Warshall', value: fw.edgesRelaxed },
          ]}
          format={(v) => `${v.toLocaleString()} checks`}
        />
        <p className="text-xs text-muted mt-2 flex gap-1.5">
          <ArrowUpDown size={12} className="mt-0.5 shrink-0" aria-hidden />
          Dijkstra settled {d.nodesVisited} of 57 buildings; Floyd-Warshall always uses all {fw.nodesVisited}.
        </p>
      </Section>
      <Section title="Along the way">
        <Conditions path={d.path} data={accessibilityData} crowd={d.crowdMultiplier ?? 1} preferences={preferences} />
      </Section>
      <Section title="Stops">
        <Stops result={d} data={accessibilityData} />
      </Section>
    </div>
  );
}
