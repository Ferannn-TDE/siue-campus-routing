'use client';

import React, { useEffect, useState } from 'react';
import { useMediaQuery } from '@/lib/useMediaQuery';

function Swatch({ children }: { children: React.ReactNode }) {
  return (
    <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true" className="shrink-0">
      {children}
    </svg>
  );
}

const ITEMS: [React.ReactNode, string][] = [
  [<rect key="r" x="1" y="5" width="16" height="4" rx="2" fill="var(--route)" />, 'Route'],
  [<circle key="s" cx="9" cy="7" r="4.5" fill="var(--settled)" />, 'Settled'],
  [<circle key="f" cx="9" cy="7" r="4" fill="var(--surface)" stroke="var(--frontier)" strokeWidth="2.5" />, 'Frontier'],
  [<circle key="u" cx="9" cy="7" r="3.5" fill="var(--unvisited)" />, 'Unvisited'],
  [
    <line key="e" x1="1" y1="7" x2="17" y2="7" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="3 3" />,
    'Graph edge (straight line)',
  ],
];

/** Explains every mark on the map. Shapes differ as well as colours. Collapsed by default on phones. */
export default function MapLegend() {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (isDesktop !== null) setOpen(isDesktop);
  }, [isDesktop]);

  return (
    <div className="absolute left-3 top-3 z-[400] rounded-lg border border-line bg-surface text-xs shadow-sm">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="map-legend"
        onClick={() => setOpen((o) => !o)}
        className="w-full text-left px-3 py-1.5 font-medium"
      >
        Legend
      </button>
      {open && (
        <ul id="map-legend" className="space-y-1 px-3 pb-2">
          {ITEMS.map(([icon, label]) => (
            <li key={label} className="flex items-center gap-2">
              <Swatch>{icon}</Swatch>
              {label}
            </li>
          ))}
          <li className="flex items-center gap-2">
            <span className="pin !w-[18px] !h-[18px] !text-[10px] !border">A</span>
            <span className="pin pin-end !w-[18px] !h-[18px] !text-[10px] !border -ml-1">B</span>
            Start and end
          </li>
        </ul>
      )}
    </div>
  );
}
