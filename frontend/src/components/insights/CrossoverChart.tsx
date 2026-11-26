'use client';

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { breakEvenQueries, totalsAt, type ExperimentSummary } from '@/lib/insights';

const H = 320;

function niceStep(max: number, ticks = 5) {
  const raw = max / ticks;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  return (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
}

const fmtMs = (ms: number) => `${ms < 10 ? ms.toFixed(2) : ms.toFixed(1)} ms`;

/**
 * Total time to answer q route queries: q Dijkstra runs (rising line) vs one
 * Floyd-Warshall run that answers every pair (flat line).
 */
export default function CrossoverChart({ summary }: { summary: ExperimentSummary }) {
  // Draw at the container's real width so text stays legible on phones.
  const wrapRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setW(Math.max(300, Math.round(el.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const narrow = W < 520;
  const M = { top: 16, right: narrow ? 92 : 150, bottom: 44, left: narrow ? 44 : 56 };
  const PW = W - M.left - M.right;
  const PH = H - M.top - M.bottom;

  const breakEven = breakEvenQueries(summary);
  const qMax = Math.max(300, Math.ceil((breakEven * 2.5) / 50) * 50);
  const yMaxRaw = Math.max(totalsAt(summary, qMax).dijkstra, summary.all_pairs.floyd_warshall_once_ms);
  const yStep = niceStep(yMaxRaw);
  const yMax = Math.ceil(yMaxRaw / yStep) * yStep;
  const xStep = niceStep(qMax, 6);

  const x = (q: number) => M.left + (q / qMax) * PW;
  const y = (ms: number) => M.top + PH - (ms / yMax) * PH;

  const [hoverQ, setHoverQ] = useState<number | null>(null);
  const hover = hoverQ === null ? null : totalsAt(summary, hoverQ);

  const xTicks = useMemo(() => Array.from({ length: Math.floor(qMax / xStep) + 1 }, (_, i) => i * xStep), [qMax, xStep]);
  const yTicks = useMemo(() => Array.from({ length: Math.round(yMax / yStep) + 1 }, (_, i) => i * yStep), [yMax, yStep]);

  const fw = summary.all_pairs.floyd_warshall_once_ms;
  const dEnd = totalsAt(summary, qMax).dijkstra;

  return (
    <figure className="space-y-3">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-label="Legend">
        <li className="flex items-center gap-2">
          <span aria-hidden className="w-4 h-[3px] rounded bg-[var(--series-1)]" /> Dijkstra, once per query
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="w-4 h-[3px] rounded bg-[var(--series-2)]" /> Floyd-Warshall, once for all pairs
        </li>
      </ul>

      <div className="relative" ref={wrapRef}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width={W}
          height={H}
          className="block select-none"
          role="img"
          aria-label={`Line chart. Repeated Dijkstra grows by ${fmtMs(
            totalsAt(summary, 1).dijkstra,
          )} per query; one Floyd-Warshall run costs ${fmtMs(fw)}. They cross at about ${Math.round(
            breakEven,
          )} queries.`}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const px = ((e.clientX - rect.left) / rect.width) * W;
            const q = Math.round(((px - M.left) / PW) * qMax);
            setHoverQ(q >= 1 && q <= qMax ? q : null);
          }}
          onMouseLeave={() => setHoverQ(null)}
        >
          {yTicks.map((t) => (
            <g key={`y${t}`}>
              <line x1={M.left} x2={M.left + PW} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
              <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-[var(--muted)] text-[11px] tabular">
                {t}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={`x${t}`} x={x(t)} y={M.top + PH + 18} textAnchor="middle" className="fill-[var(--muted)] text-[11px] tabular">
              {t}
            </text>
          ))}
          <text x={M.left + PW / 2} y={H - 6} textAnchor="middle" className="fill-[var(--muted)] text-[12px]">
            Route queries answered
          </text>
          <text
            transform={`translate(14 ${M.top + PH / 2}) rotate(-90)`}
            textAnchor="middle"
            className="fill-[var(--muted)] text-[12px]"
          >
            Total time (ms)
          </text>

          {/* Break-even */}
          <line
            x1={x(breakEven)}
            x2={x(breakEven)}
            y1={M.top}
            y2={M.top + PH}
            stroke="var(--muted)"
            strokeDasharray="3 4"
            strokeWidth={1}
          />
          <text x={x(breakEven) + 6} y={M.top + 12} className="fill-[var(--ink)] text-[12px] font-medium">
            Break-even ≈ {Math.round(breakEven)} queries
          </text>

          <line x1={x(0)} y1={y(fw)} x2={x(qMax)} y2={y(fw)} stroke="var(--series-2)" strokeWidth={2} strokeLinecap="round" />
          <line x1={x(0)} y1={y(0)} x2={x(qMax)} y2={y(dEnd)} stroke="var(--series-1)" strokeWidth={2} strokeLinecap="round" />
          <circle cx={x(breakEven)} cy={y(fw)} r={5} fill="var(--ink)" stroke="var(--surface)" strokeWidth={2} />

          {/* Direct labels */}
          <text x={x(qMax) + 8} y={y(dEnd)} dy="0.32em" className="fill-[var(--ink)] text-[12px]">
            {narrow ? 'Dijkstra' : `Dijkstra × ${qMax}`}
          </text>
          <text x={x(qMax) + 8} y={y(fw)} dy="0.32em" className="fill-[var(--ink)] text-[12px]">
            {narrow ? 'Floyd-W. × 1' : 'Floyd-Warshall × 1'}
          </text>

          {hover && hoverQ !== null && (
            <g pointerEvents="none">
              <line x1={x(hoverQ)} x2={x(hoverQ)} y1={M.top} y2={M.top + PH} stroke="var(--ink)" strokeOpacity={0.3} />
              <circle cx={x(hoverQ)} cy={y(hover.dijkstra)} r={4} fill="var(--series-1)" stroke="var(--surface)" strokeWidth={2} />
              <circle cx={x(hoverQ)} cy={y(hover.floydWarshall)} r={4} fill="var(--series-2)" stroke="var(--surface)" strokeWidth={2} />
            </g>
          )}
        </svg>

        {hover && hoverQ !== null && (
          <div
            className="absolute top-2 pointer-events-none rounded-md border border-line bg-surface shadow-sm px-2.5 py-1.5 text-xs"
            style={{
              left: `${(x(hoverQ) / W) * 100}%`,
              transform: x(hoverQ) > W / 2 ? 'translateX(calc(-100% - 10px))' : 'translateX(10px)',
            }}
          >
            <p className="font-medium tabular">
              {hoverQ} {hoverQ === 1 ? 'query' : 'queries'}
            </p>
            <p className="flex items-center gap-1.5 tabular">
              <span aria-hidden className="w-2 h-2 rounded-full bg-[var(--series-1)]" />
              Dijkstra {fmtMs(hover.dijkstra)}
            </p>
            <p className="flex items-center gap-1.5 tabular">
              <span aria-hidden className="w-2 h-2 rounded-full bg-[var(--series-2)]" />
              Floyd-Warshall {fmtMs(hover.floydWarshall)}
            </p>
          </div>
        )}
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted hover:text-ink">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular">
          <thead className="text-muted">
            <tr>
              <th className="font-normal py-1">Queries</th>
              <th className="font-normal py-1 text-right">Dijkstra total</th>
              <th className="font-normal py-1 text-right">Floyd-Warshall total</th>
            </tr>
          </thead>
          <tbody>
            {Array.from(new Set([1, 25, 50, 100, Math.round(breakEven), 150, 200, 300]))
              .sort((a, b) => a - b)
              .map((q) => {
              const t = totalsAt(summary, q);
              return (
                <tr key={q} className="border-t border-line">
                  <td className="py-1">{q}</td>
                  <td className="py-1 text-right">{fmtMs(t.dijkstra)}</td>
                  <td className="py-1 text-right">{fmtMs(t.floydWarshall)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
