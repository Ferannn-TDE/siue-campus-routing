'use client';

import React from 'react';
import { X } from 'lucide-react';

/** First-visit explainer shown above the controls while the demo race plays. */
export default function IntroCard({ onPickOwn, onClose }: { onPickOwn: () => void; onClose: () => void }) {
  return (
    <section aria-labelledby="intro-title" className="rounded-lg border border-line bg-paper p-3.5">
      <div className="flex items-start justify-between gap-2">
        <h2 id="intro-title" className="font-semibold">
          How it works
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close intro"
          className="p-1 -m-1 text-muted hover:text-ink rounded"
        >
          <X size={16} />
        </button>
      </div>
      <p className="mt-1 text-sm text-muted leading-relaxed">
        Dijkstra searches out from the start for one route; Floyd-Warshall works out every route at once. Here they
        race from the Morris University Center to the Engineering Building.
      </p>
      <button
        type="button"
        onClick={onPickOwn}
        className="mt-3 h-9 px-3.5 rounded-lg bg-ink text-surface text-sm font-medium"
      >
        Pick your own route
      </button>
    </section>
  );
}
