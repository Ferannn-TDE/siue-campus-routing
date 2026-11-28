'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import L, { type LatLngExpression } from 'leaflet';
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, ZoomControl, useMap } from 'react-leaflet';
import type { Edge, Node } from '@/types';
import type { StepState } from '@/lib/steps';
import type { MapSync } from '@/lib/mapSync';

export type MapTheme = 'light' | 'dark';

// Stadia Maps works on localhost without a key; a deployed site needs its domain
// registered with a (free) Stadia account. Override both URLs and the attribution
// to use another provider.
const TILE_URLS: Record<MapTheme, string> = {
  light:
    process.env.NEXT_PUBLIC_TILE_URL_LIGHT ?? 'https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png',
  dark:
    process.env.NEXT_PUBLIC_TILE_URL_DARK ??
    'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png',
};

const ATTRIBUTION =
  process.env.NEXT_PUBLIC_TILE_ATTRIBUTION ??
  '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> ' +
    '&copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> ' +
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export interface LeafletMapProps {
  nodes: Node[];
  edges: Edge[];
  path: string[];
  stepState: StepState;
  selectedStart: string | null;
  selectedEnd: string | null;
  onNodeClick: (nodeId: string) => void;
  theme?: MapTheme;
  /** Accessible name; must differ between maps shown side by side. */
  mapLabel?: string;
  /** Draw the route progressively when it changes. */
  animateRoute?: boolean;
  /** Mirror pan/zoom with other maps sharing this sync bus. */
  sync?: MapSync;
}

type NodeState = 'route' | 'current' | 'frontier' | 'settled' | 'unvisited';

const RADIUS: Record<NodeState, number> = { route: 6, current: 8, frontier: 6, settled: 5, unvisited: 4 };

function pinIcon(kind: 'start' | 'end') {
  return L.divIcon({
    className: '',
    html: `<div class="pin ${kind === 'end' ? 'pin-end' : ''}">${kind === 'start' ? 'A' : 'B'}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

export default function LeafletMap({
  nodes,
  edges,
  path,
  stepState,
  selectedStart,
  selectedEnd,
  onNodeClick,
  theme = 'light',
  animateRoute = true,
  sync,
  mapLabel = 'Campus map',
}: LeafletMapProps) {
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const pos = (n: Node): LatLngExpression => [n.latitude, n.longitude];

  const bounds = useMemo(() => coreBounds(nodes), [nodes]);

  const routeIds = useMemo(() => new Set(path), [path]);
  const routeLatLngs = useMemo(
    () => path.map((id) => byId.get(id)).filter((n): n is Node => Boolean(n)).map(pos),
    [path, byId],
  );

  const stateOf = (id: string): NodeState => {
    if (id === stepState.current) return 'current';
    if (stepState.frontier.has(id)) return 'frontier';
    if (stepState.settled.has(id)) return 'settled';
    if (routeIds.has(id)) return 'route';
    return 'unvisited';
  };

  const startIcon = useMemo(() => pinIcon('start'), []);
  const endIcon = useMemo(() => pinIcon('end'), []);
  const start = selectedStart ? byId.get(selectedStart) : undefined;
  const end = selectedEnd ? byId.get(selectedEnd) : undefined;

  // Leaflet reads its animation options once, when the map is created.
  const reduceMotion = prefersReducedMotion();

  return (
    <MapContainer
      bounds={bounds}
      boundsOptions={{ padding: [24, 24] }}
      zoomControl={false}
      minZoom={13}
      maxZoom={19}
      className="h-full w-full"
      keyboard
      zoomAnimation={!reduceMotion}
      fadeAnimation={!reduceMotion}
      markerZoomAnimation={!reduceMotion}
    >
      <KeyboardAccess label={mapLabel} />
      <TileLayer key={theme} url={TILE_URLS[theme]} attribution={ATTRIBUTION} maxZoom={20} />
      <ZoomControl position="topright" />
      <Viewport bounds={bounds} route={routeLatLngs} />
      {sync && <SyncView sync={sync} />}

      {/*
        className and interactive go in as direct props, not pathOptions: react-leaflet
        applies pathOptions later through setStyle(), which Leaflet ignores for both.
        Dev hid this because Strict Mode re-adds each layer.
      */}
      {edges.map((e) => {
        const a = byId.get(e.source);
        const b = byId.get(e.target);
        if (!a || !b) return null;
        return (
          <Polyline
            key={`${e.source}-${e.target}`}
            positions={[pos(a), pos(b)]}
            className="graph-edge"
            interactive={false}
          />
        );
      })}

      {routeLatLngs.length > 1 && (
        <RouteLine key={path.join('>')} positions={routeLatLngs} animate={animateRoute} />
      )}

      {nodes.map((n) => {
        const state = stateOf(n.id);
        return (
          <CircleMarker
            // Leaflet only applies className on creation, so the key includes the state.
            key={`${n.id}:${state}`}
            center={pos(n)}
            radius={RADIUS[state]}
            className={`node node-${state}`}
            fillOpacity={1}
            opacity={1}
            eventHandlers={{ click: () => onNodeClick(n.id) }}
          >
            <Tooltip direction="top" offset={[0, -6]} className="building-tooltip">
              {n.name}
            </Tooltip>
          </CircleMarker>
        );
      })}

      {start && (
        <Marker position={pos(start)} icon={startIcon} eventHandlers={{ click: () => onNodeClick(start.id) }}>
          <Tooltip direction="top" offset={[0, -14]} className="building-tooltip">
            Start: {start.name}
          </Tooltip>
        </Marker>
      )}
      {end && (
        <Marker position={pos(end)} icon={endIcon} eventHandlers={{ click: () => onNodeClick(end.id) }}>
          <Tooltip direction="top" offset={[0, -14]} className="building-tooltip">
            End: {end.name}
          </Tooltip>
        </Marker>
      )}
    </MapContainer>
  );
}

/** The route, drawn along its real on-screen length the first time it appears. */
function RouteLine({ positions, animate }: { positions: LatLngExpression[]; animate: boolean }) {
  const ref = useRef<L.Polyline>(null);

  useEffect(() => {
    const el = ref.current?.getElement() as SVGPathElement | undefined;
    if (!el || !animate || prefersReducedMotion()) return;
    const length = el.getTotalLength();
    el.style.transition = 'none';
    el.style.strokeDasharray = `${length}`;
    el.style.strokeDashoffset = `${length}`;
    el.getBoundingClientRect(); // commit the start state before transitioning
    el.style.transition = 'stroke-dashoffset 1.4s ease-in-out';
    el.style.strokeDashoffset = '0';
    const clear = () => {
      el.style.strokeDasharray = '';
      el.style.strokeDashoffset = '';
      el.style.transition = '';
    };
    el.addEventListener('transitionend', clear, { once: true });
    return () => el.removeEventListener('transitionend', clear);
  }, [animate]);

  return <Polyline ref={ref} positions={positions} className="route-line" interactive={false} />;
}

/**
 * Bounds of the campus core: buildings within 3x the median distance of the
 * median point. Outliers such as the Physics Observatory (~2 km away) stay
 * reachable by panning instead of shrinking the opening view.
 */
export function coreBounds(nodes: Node[]): L.LatLngBounds {
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const center = L.latLng(median(nodes.map((n) => n.latitude)), median(nodes.map((n) => n.longitude)));
  const dists = nodes.map((n) => center.distanceTo([n.latitude, n.longitude]));
  const limit = 3 * median(dists);
  const core = nodes.filter((_, i) => dists[i] <= limit);
  return L.latLngBounds((core.length ? core : nodes).map((n) => [n.latitude, n.longitude]));
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Keyboard users choose buildings with the From/To search boxes, which list
 * all of them. Without this, Chrome puts every one of Leaflet's SVG dots and
 * the start/end pins in the Tab order as unnamed stops. The map itself stays
 * focusable so it can be panned and zoomed with the arrow and +/- keys.
 */
function KeyboardAccess({ label }: { label: string }) {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    container.setAttribute('role', 'region');
    container.setAttribute(
      'aria-label',
      `${label}. Arrow keys pan, plus and minus zoom. Choose buildings with the From and To boxes.`,
    );
    const untab = (layer: L.Layer) => {
      const el = (layer as L.Path | L.Marker).getElement?.();
      el?.setAttribute('tabindex', '-1');
    };
    map.eachLayer(untab);
    const onAdd = (e: L.LayerEvent) => untab(e.layer);
    map.on('layeradd', onAdd);
    return () => {
      map.off('layeradd', onAdd);
    };
  }, [map, label]);
  return null;
}

/** Keeps the view sensible: refit on resize, and bring a new route fully into view. */
function Viewport({ bounds, route }: { bounds: L.LatLngBounds; route: LatLngExpression[] }) {
  const map = useMap();

  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  useEffect(() => {
    map.fitBounds(bounds, { padding: [24, 24] });
  }, [map, bounds]);

  useEffect(() => {
    if (route.length < 2) return;
    const routeBounds = L.latLngBounds(route);
    if (!map.getBounds().contains(routeBounds)) {
      if (prefersReducedMotion()) map.fitBounds(routeBounds, { padding: [60, 60], maxZoom: 17, animate: false });
      else map.flyToBounds(routeBounds, { padding: [60, 60], duration: 0.6, maxZoom: 17 });
    }
  }, [map, route]);

  return null;
}

/** Publishes this map's view and follows views published by the others. */
function SyncView({ sync }: { sync: MapSync }) {
  const map = useMap();
  useEffect(() => {
    const me = Symbol('map');
    let applying = false;
    const onMove = () => {
      if (!applying) sync.publish({ center: map.getCenter(), zoom: map.getZoom() }, me);
    };
    map.on('move', onMove);
    const unsubscribe = sync.subscribe((view, source) => {
      if (source === me) return;
      applying = true;
      map.setView(view.center, view.zoom, { animate: false });
      applying = false;
    });
    return () => {
      map.off('move', onMove);
      unsubscribe();
    };
  }, [map, sync]);
  return null;
}
