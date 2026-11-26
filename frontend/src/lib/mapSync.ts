import type { LatLngExpression } from 'leaflet';

export interface MapView {
  center: LatLngExpression;
  zoom: number;
}

type Listener = (view: MapView, source: symbol) => void;

/** Tiny pub/sub so several maps can mirror each other's pan and zoom. */
export interface MapSync {
  publish: (view: MapView, source: symbol) => void;
  subscribe: (listener: Listener) => () => void;
}

export function createMapSync(): MapSync {
  const listeners = new Set<Listener>();
  return {
    publish: (view, source) => listeners.forEach((l) => l(view, source)),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
