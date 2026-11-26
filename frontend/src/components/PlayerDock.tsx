'use client';

import React from 'react';
import { ChevronFirst, ChevronLast, PanelRight, Pause, Play, StepBack, StepForward } from 'lucide-react';
import type { AlgorithmStep } from '@/types';
import type { Playback } from '@/lib/usePlayback';

interface PlayerDockProps {
  steps: AlgorithmStep[];
  playback: Playback;
  algorithmName: string;
  traceOptions?: { id: string; label: string }[];
  traceId?: string;
  onTraceChange?: (id: string) => void;
  statePanelOpen: boolean;
  onToggleStatePanel: () => void;
}

function DockButton({
  label,
  onClick,
  disabled,
  children,
  primary,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`grid place-items-center rounded-md disabled:opacity-30 ${
        primary ? 'w-9 h-9 bg-ink text-surface' : 'w-8 h-8 text-ink hover:bg-paper'
      }`}
    >
      {children}
    </button>
  );
}

export default function PlayerDock({
  steps,
  playback,
  algorithmName,
  traceOptions,
  traceId,
  onTraceChange,
  statePanelOpen,
  onToggleStatePanel,
}: PlayerDockProps) {
  const { index, playing, speed, setIndex, setSpeed, dispatch } = playback;
  const step = steps[index];
  const last = steps.length - 1;

  return (
    <section
      aria-label="Step player"
      className="rounded-xl border border-line bg-surface shadow-lg px-3 py-2.5 w-full max-w-3xl"
    >
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-0.5">
          <DockButton label="First step (Home)" onClick={() => dispatch('first')} disabled={index === 0}>
            <ChevronFirst size={18} />
          </DockButton>
          <DockButton label="Previous step (←)" onClick={() => dispatch('prev')} disabled={index === 0}>
            <StepBack size={16} />
          </DockButton>
          <DockButton label={playing ? 'Pause (Space)' : 'Play (Space)'} onClick={() => dispatch('toggle')} primary>
            {playing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
          </DockButton>
          <DockButton label="Next step (→)" onClick={() => dispatch('next')} disabled={index === last}>
            <StepForward size={16} />
          </DockButton>
          <DockButton label="Last step (End)" onClick={() => dispatch('last')} disabled={index === last}>
            <ChevronLast size={18} />
          </DockButton>
        </div>

        <label className="flex-1 min-w-[140px]">
          <span className="sr-only">Step</span>
          <input
            type="range"
            min={0}
            max={last}
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
            className="w-full accent-[var(--ink)]"
            aria-valuetext={`Step ${index + 1} of ${steps.length}`}
          />
        </label>

        <span className="text-sm tabular text-muted whitespace-nowrap">
          {index + 1} / {steps.length}
        </span>

        <label className="flex items-center gap-2 text-sm text-muted">
          <span className="whitespace-nowrap tabular w-[72px] text-right">{speed} steps/s</span>
          <input
            type="range"
            min={1}
            max={30}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="w-20 accent-[var(--ink)]"
            aria-label="Playback speed in steps per second"
          />
        </label>

        <DockButton
          label={statePanelOpen ? 'Hide algorithm state' : 'Show algorithm state'}
          onClick={onToggleStatePanel}
        >
          <PanelRight size={16} className={statePanelOpen ? 'text-settled' : ''} />
        </DockButton>
      </div>

      <div className="mt-1.5 flex items-baseline gap-3 min-w-0">
        {traceOptions && traceOptions.length > 1 ? (
          <div role="radiogroup" aria-label="Trace" className="flex gap-1 shrink-0">
            {traceOptions.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={t.id === traceId}
                onClick={() => onTraceChange?.(t.id)}
                className={`text-xs px-2 py-0.5 rounded-full border ${
                  t.id === traceId ? 'border-ink text-ink' : 'border-line text-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-xs font-medium shrink-0">{algorithmName}</span>
        )}
        <p className="text-sm truncate" aria-live={playing ? 'off' : 'polite'}>
          {step?.message}
        </p>
      </div>
    </section>
  );
}
