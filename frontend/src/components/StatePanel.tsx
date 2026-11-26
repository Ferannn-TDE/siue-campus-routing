'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { AlgorithmStep, FloydWarshallTrace, Node } from '@/types';
import { stepState } from '@/lib/steps';
import { matrixAt, maxDistance } from '@/lib/heatmap';
import { useTheme } from '@/lib/useTheme';

interface StatePanelProps {
  algorithm: 'dijkstra' | 'floydWarshall';
  step: AlgorithmStep | null;
  nodes: Node[];
  trace: FloydWarshallTrace | null;
  traceError: string | null;
  startId: string | null;
  onClose: () => void;
}

export default function StatePanel({ algorithm, step, nodes, trace, traceError, startId, onClose }: StatePanelProps) {
  return (
    <aside
      aria-label="Algorithm state"
      className="w-full md:w-[320px] h-full overflow-y-auto scrollbar-thin bg-surface border-l border-line p-4"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-medium">{algorithm === 'dijkstra' ? 'Priority queue' : 'Distance matrix'}</h2>
        <button type="button" onClick={onClose} aria-label="Close algorithm state" className="p-1 -m-1 text-muted hover:text-ink">
          <X size={18} />
        </button>
      </div>
      {step && <Counters step={step} />}
      {algorithm === 'dijkstra' ? (
        <DijkstraState step={step} nodes={nodes} />
      ) : (
        <FloydState step={step} nodes={nodes} trace={trace} error={traceError} startId={startId} />
      )}
    </aside>
  );
}

function Counters({ step }: { step: AlgorithmStep }) {
  return (
    <dl className="grid grid-cols-2 gap-2 mb-4 text-sm">
      <div className="rounded-lg bg-paper px-3 py-2">
        <dt className="text-xs text-muted">Nodes visited</dt>
        <dd className="font-medium tabular">{step.nodesVisited.toLocaleString()}</dd>
      </div>
      <div className="rounded-lg bg-paper px-3 py-2">
        <dt className="text-xs text-muted">Relaxation checks</dt>
        <dd className="font-medium tabular">{step.edgesRelaxed.toLocaleString()}</dd>
      </div>
    </dl>
  );
}

// ── Dijkstra ─────────────────────────────────────────────────────────────────

const STATE_MARK: Record<'settled' | 'frontier' | 'unvisited' | 'current', string> = {
  settled: 'bg-settled',
  frontier: 'bg-surface border-2 border-frontier',
  unvisited: 'bg-unvisited',
  current: 'bg-frontier ring-2 ring-ink',
};

function Mark({ state, className = '' }: { state: keyof typeof STATE_MARK; className?: string }) {
  return <span aria-hidden className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${STATE_MARK[state]} ${className}`} />;
}

function DijkstraState({ step, nodes }: { step: AlgorithmStep | null; nodes: Node[] }) {
  const state = stepState(step);
  const names = useMemo(() => new Map(nodes.map((n) => [n.id, n.name])), [nodes]);

  const queue = [...state.frontier]
    .map((id) => ({ id, d: step?.distances[id] ?? -1 }))
    .sort((a, b) => a.d - b.d);

  const stateOf = (id: string): keyof typeof STATE_MARK =>
    id === state.current ? 'current' : state.frontier.has(id) ? 'frontier' : state.settled.has(id) ? 'settled' : 'unvisited';

  return (
    <div className="space-y-5">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
        <li className="flex items-center gap-1.5"><Mark state="current" />Current</li>
        <li className="flex items-center gap-1.5"><Mark state="frontier" />Frontier (in queue)</li>
        <li className="flex items-center gap-1.5"><Mark state="settled" />Settled</li>
        <li className="flex items-center gap-1.5"><Mark state="unvisited" />Unvisited</li>
      </ul>

      <section>
        <h3 className="text-sm font-medium mb-1.5">
          Queue <span className="text-muted font-normal">({queue.length}, nearest first)</span>
        </h3>
        {queue.length === 0 ? (
          <p className="text-sm text-muted">Empty.</p>
        ) : (
          <ol className="space-y-1">
            {queue.map(({ id, d }, i) => (
              <li key={id} className={`flex items-center gap-2 text-sm ${i === 0 ? 'font-medium' : ''}`}>
                <Mark state="frontier" />
                <span className="flex-1 truncate">{names.get(id) ?? id}</span>
                <span className="tabular text-muted">{d.toFixed(1)} m</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h3 className="text-sm font-medium mb-1.5">All {nodes.length} buildings</h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(14px,1fr))] gap-1">
          {nodes.map((n) => (
            <span key={n.id} title={`${n.name}: ${stateOf(n.id)}`} className="grid place-items-center h-3.5">
              <Mark state={stateOf(n.id)} />
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}

// ── Floyd-Warshall heatmap ───────────────────────────────────────────────────

const CELL = 5;

function iterationsDone(step: AlgorithmStep | null, n: number): number {
  if (!step) return 0;
  if (step.iteration !== undefined) return step.iteration;
  return step.action === 'found' || step.action === 'exhausted' ? n : 0;
}

/** Interpolate between two hex colours. */
function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

function FloydState({
  step,
  nodes,
  trace,
  error,
  startId,
}: {
  step: AlgorithmStep | null;
  nodes: Node[];
  trace: FloydWarshallTrace | null;
  error: string | null;
  startId: string | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();
  const [hover, setHover] = useState<{ i: number; j: number } | null>(null);

  const n = trace?.nodes.length ?? 0;
  const done = iterationsDone(step, n);
  const matrix = useMemo(() => (trace ? matrixAt(trace, done) : null), [trace, done]);
  const max = useMemo(() => (trace ? maxDistance(trace) : 1), [trace]);
  const names = useMemo(() => new Map(nodes.map((nd) => [nd.id, nd.name])), [nodes]);
  const startIdx = trace && startId ? trace.nodes.indexOf(startId) : -1;
  const kIdx = done > 0 && done <= n ? done - 1 : -1;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !matrix) return;
    const css = getComputedStyle(document.documentElement);
    const v = (name: string) => css.getPropertyValue(name).trim();
    const dark = theme === 'dark';
    const near = dark ? '#cfe0f5' : '#173f6e';
    const far = dark ? '#22324a' : '#e4ecf6';

    const dpr = window.devicePixelRatio || 1;
    canvas.width = n * CELL * dpr;
    canvas.height = n * CELL * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = v('--paper');
    ctx.fillRect(0, 0, n * CELL, n * CELL);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const d = matrix[i][j];
        ctx.fillStyle = d < 0 ? v('--line') : mix(near, far, Math.sqrt(d / max));
        ctx.fillRect(j * CELL, i * CELL, CELL, CELL);
      }
    }
    ctx.lineWidth = 1.5;
    if (kIdx >= 0) {
      ctx.strokeStyle = v('--frontier');
      ctx.strokeRect(0.75, kIdx * CELL + 0.75, n * CELL - 1.5, CELL - 1.5);
      ctx.strokeRect(kIdx * CELL + 0.75, 0.75, CELL - 1.5, n * CELL - 1.5);
    }
    if (startIdx >= 0) {
      ctx.strokeStyle = v('--route');
      ctx.strokeRect(0.75, startIdx * CELL + 0.75, n * CELL - 1.5, CELL - 1.5);
    }
  }, [matrix, n, max, kIdx, startIdx, theme]);

  if (error) return <p className="text-sm text-route">{error}</p>;
  if (!trace || !matrix) {
    return <div className="w-full aspect-square rounded bg-paper animate-pulse" aria-label="Loading distance matrix" />;
  }

  const reachable = matrix.reduce((s, row) => s + row.filter((d) => d >= 0).length, 0);
  const hovered = hover ? matrix[hover.i][hover.j] : null;

  return (
    <div className="space-y-3">
      <p className="text-sm">
        Intermediates tried: <span className="tabular font-medium">{done}</span> of {n}
        {kIdx >= 0 && <span className="text-muted"> (latest: {names.get(trace.nodes[kIdx])})</span>}
      </p>
      <canvas
        ref={canvasRef}
        style={{ width: n * CELL, height: n * CELL }}
        className="block mx-auto rounded-sm cursor-crosshair"
        role="img"
        aria-label={`Distance matrix after ${done} of ${n} intermediates: ${reachable.toLocaleString()} of ${(n * n).toLocaleString()} pairs have a known distance.`}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const j = Math.floor((e.clientX - rect.left) / CELL);
          const i = Math.floor((e.clientY - rect.top) / CELL);
          setHover(i >= 0 && j >= 0 && i < n && j < n ? { i, j } : null);
        }}
        onMouseLeave={() => setHover(null)}
      />
      <p className="text-xs text-muted min-h-[2.5em]">
        {hover
          ? `${names.get(trace.nodes[hover.i])} → ${names.get(trace.nodes[hover.j])}: ${
              hovered !== null && hovered >= 0 ? `${hovered.toFixed(1)} m` : 'no path yet'
            }`
          : `Hover a cell to read one distance. ${theme === 'dark' ? 'Brighter' : 'Darker'} is shorter; grey cells have no path yet.`}
      </p>
      <ul className="space-y-1 text-xs text-muted">
        <li className="flex items-center gap-2">
          <span aria-hidden className="w-4 h-1.5 rounded-sm bg-route" /> Row of the start building
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="w-4 h-1.5 rounded-sm bg-frontier" /> Row and column of the latest intermediate k
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="w-4 h-1.5 rounded-sm bg-line" /> No path found yet
        </li>
      </ul>
    </div>
  );
}
