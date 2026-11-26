'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Check, Pause, Play, RotateCcw } from 'lucide-react';
import CampusMap from '@/components/map/CampusMap';
import type { ComparisonResponse, Edge, Node, PathResponse } from '@/types';
import { stepState } from '@/lib/steps';
import { checksRatio, rateFromSlider, rateToFinishIn, sliderFromRate, stepAtOps, totalOps } from '@/lib/race';
import { useRace } from '@/lib/useRace';
import { createMapSync } from '@/lib/mapSync';
import { isTypingTarget } from '@/lib/playback';
import type { MapTheme } from '@/components/map/LeafletMap';

interface RaceViewProps {
  comparison: ComparisonResponse;
  raceKey: string;
  nodes: Node[];
  edges: Edge[];
  selectedStart: string | null;
  selectedEnd: string | null;
  onNodeClick: (id: string) => void;
  theme?: MapTheme;
  /** Start at the rate that finishes the race in about TARGET_SECONDS (used by the intro). */
  autoSpeed?: boolean;
}

/** Playback length the "~10 s" preset and the intro aim for. */
const TARGET_SECONDS = 10;
const PRESETS = [
  { rate: 500, label: '500' },
  { rate: 2_000, label: '2k' },
  { rate: 10_000, label: '10k' },
];

const fmtSeconds = (s: number) => (s < 10 ? s.toFixed(2) : s < 100 ? s.toFixed(1) : Math.round(s).toString());

export default function RaceView({
  comparison,
  raceKey,
  nodes,
  edges,
  selectedStart,
  selectedEnd,
  onNodeClick,
  theme,
  autoSpeed = false,
}: RaceViewProps) {
  const sides = [
    { id: 'dijkstra', label: 'Dijkstra', data: comparison.dijkstra },
    { id: 'floydWarshall', label: 'Floyd-Warshall', data: comparison.floydWarshall },
  ] as const;

  const maxOps = Math.max(...sides.map((s) => totalOps(s.data.steps)));
  const autoRate = rateToFinishIn(maxOps, TARGET_SECONDS);
  const race = useRace(maxOps, raceKey, autoSpeed ? autoRate : undefined);
  const dTotal = totalOps(comparison.dijkstra.steps);
  const fwTotal = totalOps(comparison.floydWarshall.steps);
  const ratio = fwTotal >= dTotal ? checksRatio(fwTotal, dTotal) : checksRatio(dTotal, fwTotal);
  const [moreName, fewerName] = fwTotal >= dTotal ? ['Floyd-Warshall', 'Dijkstra'] : ['Dijkstra', 'Floyd-Warshall'];
  const sync = useMemo(() => createMapSync(), []);

  const { toggle } = race;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || isTypingTarget(e.target) || (e.target as HTMLElement | null)?.tagName === 'BUTTON') return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  // Playback time at which each side finished, recorded as it happens
  // (it cannot be derived afterwards because the speed can change mid-race).
  const [finishedAt, setFinishedAt] = useState<Record<string, number>>({});
  const totals = { dijkstra: totalOps(comparison.dijkstra.steps), floydWarshall: totalOps(comparison.floydWarshall.steps) };
  useEffect(() => {
    if (race.ops === 0) {
      setFinishedAt({});
      return;
    }
    setFinishedAt((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const [id, total] of Object.entries(totals)) {
        if (race.ops >= total && next[id] === undefined && race.seconds > 0) {
          next[id] = race.seconds;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- totals derive from comparison
  }, [race.ops, race.seconds, comparison]);

  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="flex-1 min-h-0 grid grid-rows-2 md:grid-rows-1 md:grid-cols-2 gap-px bg-line">
        {sides.map((s) => (
          <RaceSide
            key={s.id}
            label={s.label}
            data={s.data}
            ops={race.ops}
            finishedAt={finishedAt[s.id]}
            nodes={nodes}
            edges={edges}
            selectedStart={selectedStart}
            selectedEnd={selectedEnd}
            onNodeClick={onNodeClick}
            sync={sync}
            theme={theme}
          />
        ))}
      </div>

      <div className="absolute inset-x-2 bottom-3 md:inset-x-3 md:bottom-6 z-[500] flex justify-center pointer-events-none">
        <section
          aria-label="Race controls"
          className="pointer-events-auto w-full max-w-2xl rounded-xl border border-line bg-surface shadow-lg px-3 py-2.5"
        >
          <p aria-live="polite" className="empty:hidden mb-2 text-sm">
            {race.finished && ratio && (
              <>
                <span className="font-medium">
                  {moreName} did <span className="tabular">{ratio}×</span> as many checks as {fewerName} for this
                  route.
                </span>{' '}
                <span className="text-muted">
                  Measured run time: Dijkstra{' '}
                  <span className="tabular">{comparison.dijkstra.executionTimeMs.toFixed(3)} ms</span>, Floyd-Warshall{' '}
                  <span className="tabular">{comparison.floydWarshall.executionTimeMs.toFixed(3)} ms</span>.
                </span>
              </>
            )}
          </p>
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={race.toggle}
              aria-label={race.playing ? 'Pause race' : race.finished ? 'Replay race' : 'Play race'}
              className="grid place-items-center w-9 h-9 rounded-md bg-ink text-surface"
            >
              {race.playing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={race.restart}
              aria-label="Restart race"
              title="Restart race"
              className="grid place-items-center w-8 h-8 rounded-md hover:bg-paper"
            >
              <RotateCcw size={16} />
            </button>
            {/* Phones get the presets only; the slider would add a row over the maps. */}
            <label className="hidden md:flex items-center gap-2 md:flex-1 text-sm">
              <span className="text-muted whitespace-nowrap">Speed</span>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(sliderFromRate(race.rate) * 1000)}
                onChange={(e) => race.setRate(rateFromSlider(Number(e.target.value) / 1000))}
                className="flex-1 accent-[var(--ink)]"
                aria-label="Race speed in relaxation checks per second"
                aria-valuetext={`${race.rate.toLocaleString()} checks per second`}
              />
              <span className="tabular whitespace-nowrap text-right md:w-[118px]">
                {race.rate.toLocaleString()} checks/s
              </span>
            </label>
            <span className="ml-auto md:ml-0 text-sm text-muted tabular whitespace-nowrap">Playback {fmtSeconds(race.seconds)} s</span>
          </div>
          <div role="group" aria-label="Speed presets" className="mt-2 flex flex-wrap items-center gap-1 text-xs">
            <span className="md:hidden mr-1 text-muted">Speed</span>
            {PRESETS.map((p) => (
              <PresetButton
                key={p.label}
                active={race.rate === p.rate}
                onClick={() => race.setRate(p.rate)}
                label={`${p.rate.toLocaleString()} checks per second`}
              >
                {p.label}
              </PresetButton>
            ))}
            <span className="hidden md:inline mx-1 text-muted">checks/s</span>
            <PresetButton
              active={race.rate === autoRate}
              onClick={() => race.setRate(autoRate)}
              label={`Finish in about ${TARGET_SECONDS} seconds (${autoRate.toLocaleString()} checks per second)`}
            >
              Finish in ~{TARGET_SECONDS} s
            </PresetButton>
          </div>
          <p className="hidden md:block mt-1.5 text-xs text-muted">
            Both algorithms advance at the same number of relaxation checks per second, so the one that does
            more work takes longer. Counters are the real values from each run.
          </p>
        </section>
      </div>
    </div>
  );
}

function PresetButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`h-7 px-2.5 rounded-md border tabular ${active ? 'border-ink bg-ink text-surface' : 'border-line text-ink hover:bg-paper'}`}
    >
      {children}
    </button>
  );
}

function RaceSide({
  label,
  data,
  ops,
  finishedAt,
  nodes,
  edges,
  selectedStart,
  selectedEnd,
  onNodeClick,
  sync,
  theme,
}: {
  label: string;
  data: PathResponse;
  ops: number;
  finishedAt: number | undefined;
  nodes: Node[];
  edges: Edge[];
  selectedStart: string | null;
  selectedEnd: string | null;
  onNodeClick: (id: string) => void;
  sync: ReturnType<typeof createMapSync>;
  theme?: MapTheme;
}) {
  const index = stepAtOps(data.steps, ops);
  const step = data.steps[index] ?? null;
  const done = ops >= totalOps(data.steps);

  return (
    <div className="relative min-h-0 bg-paper">
      <CampusMap
        nodes={nodes}
        edges={edges}
        path={done && data.success ? data.path : []}
        stepState={stepState(step)}
        selectedStart={selectedStart}
        selectedEnd={selectedEnd}
        onNodeClick={onNodeClick}
        sync={sync}
        theme={theme}
        showLegend={false}
        mapLabel={`${label} map`}
      />
      <div className="absolute left-2 top-2 md:left-3 md:top-3 z-[450] rounded-lg border border-line bg-surface shadow-sm px-2.5 py-1.5 md:px-3 md:py-2 md:min-w-[220px] text-xs md:text-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-medium">{label}</h2>
          {done ? (
            <span className="flex items-center gap-1 text-xs text-settled font-medium">
              <Check size={14} aria-hidden /> Done
            </span>
          ) : (
            <span className="text-xs text-muted">Step {index + 1} of {data.steps.length}</span>
          )}
        </div>
        <dl className="grid grid-cols-[auto_auto] gap-x-4 mt-1 [&>dt]:whitespace-nowrap">
          <dt className="text-muted">Nodes visited</dt>
          <dd className="tabular text-right">{(step?.nodesVisited ?? 0).toLocaleString()}</dd>
          <dt className="text-muted">Relaxation checks</dt>
          <dd className="tabular text-right">{(step?.edgesRelaxed ?? 0).toLocaleString()}</dd>
          <dt className="text-muted">Measured run time</dt>
          <dd className="tabular text-right">{data.executionTimeMs.toFixed(3)} ms</dd>
        </dl>
        {done && finishedAt !== undefined && (
          <p className="text-xs text-muted mt-1">Finished after {fmtSeconds(finishedAt)} s of playback</p>
        )}
      </div>
    </div>
  );
}
