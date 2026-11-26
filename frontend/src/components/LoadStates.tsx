import React from 'react';
import { MousePointerClick } from 'lucide-react';

function Bar({ className }: { className: string }) {
  return <div className={`rounded-md bg-paper animate-pulse ${className}`} />;
}

/** Placeholder for the control column while campus data loads. */
export function ControlsSkeleton() {
  return (
    <div className="p-4 space-y-5" aria-hidden>
      <div className="space-y-2">
        <Bar className="h-4 w-16" />
        <Bar className="h-10 w-full" />
        <Bar className="h-10 w-full" />
      </div>
      <Bar className="h-10 w-full" />
      <div className="space-y-2">
        <Bar className="h-4 w-20" />
        <Bar className="h-9 w-full" />
      </div>
      <div className="space-y-2">
        <Bar className="h-4 w-24" />
        <Bar className="h-5 w-3/4" />
        <Bar className="h-5 w-2/3" />
      </div>
    </div>
  );
}

export function ResultsSkeleton() {
  return (
    <div className="border-t border-line pt-4 space-y-3" aria-label="Finding route" role="status">
      <Bar className="h-8 w-40" />
      <Bar className="h-4 w-48" />
      <div className="grid grid-cols-3 gap-2">
        <Bar className="h-10" />
        <Bar className="h-10" />
        <Bar className="h-10" />
      </div>
    </div>
  );
}

export function ResultsEmpty({ ready }: { ready: boolean }) {
  return (
    <div className="border-t border-line pt-4 flex gap-3 text-sm text-muted">
      <MousePointerClick size={18} className="shrink-0 mt-0.5" aria-hidden />
      <p>
        {ready
          ? 'Press Find route to see both algorithms work through the campus.'
          : 'Pick a start and an end: search above, or click two buildings on the map.'}
      </p>
    </div>
  );
}

/** What the map area shows before the campus graph is available. */
export function MapStatus({
  state,
  seconds,
  onRetry,
}: {
  state: 'loading' | 'waking' | 'error';
  seconds: number;
  onRetry: () => void;
}) {
  if (state === 'loading') {
    return (
      <div className="absolute inset-0 bg-paper animate-pulse" role="status" aria-label="Loading the campus map" />
    );
  }
  return (
    <div className="absolute inset-0 grid place-items-center bg-paper p-6 text-center">
      <div className="max-w-sm" role={state === 'error' ? 'alert' : 'status'}>
        {state === 'waking' ? (
          <>
            <div className="spinner mx-auto mb-4" aria-hidden />
            <p className="font-medium">Waking up the routing server…</p>
            <p className="text-sm text-muted mt-1">
              It sleeps when nobody is using it, so the first visit can take up to a minute.{' '}
              <span className="tabular">{seconds}s</span>
            </p>
          </>
        ) : (
          <>
            <p className="font-medium">The routing server isn’t responding.</p>
            <p className="text-sm text-muted mt-1">
              Running locally? Start it with{' '}
              <code className="px-1 rounded bg-surface border border-line">make backend</code>.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 h-9 px-4 rounded-lg bg-ink text-surface text-sm font-medium"
            >
              Try again
            </button>
          </>
        )}
      </div>
    </div>
  );
}
