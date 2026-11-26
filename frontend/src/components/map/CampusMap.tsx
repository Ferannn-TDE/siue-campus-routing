'use client';

import dynamic from 'next/dynamic';
import React from 'react';
import type { LeafletMapProps } from './LeafletMap';
import MapLegend from './MapLegend';

// Leaflet touches `window` on import, so it only loads in the browser.
const LeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-paper animate-pulse" aria-label="Loading map" />,
});

export default function CampusMap({ showLegend = true, ...props }: LeafletMapProps & { showLegend?: boolean }) {
  return (
    <div className="relative h-full w-full isolate">
      <LeafletMap {...props} />
      {showLegend && <MapLegend />}
    </div>
  );
}
