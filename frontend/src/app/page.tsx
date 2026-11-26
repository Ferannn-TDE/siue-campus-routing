'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';

import TopBar from '@/components/TopBar';
import CampusMap from '@/components/map/CampusMap';
import AlgorithmSelector, { type AlgorithmChoice } from '@/components/AlgorithmSelector';
import BuildingSelector from '@/components/BuildingSelector';
import ResultsPanel from '@/components/ResultsPanel';
import PlayerDock from '@/components/PlayerDock';
import StatePanel from '@/components/StatePanel';
import RaceView from '@/components/RaceView';
import BottomSheet from '@/components/BottomSheet';
import PreferencesPanel from '@/components/PreferencesPanel';
import { api } from '@/lib/api';
import { stepState } from '@/lib/steps';
import { usePlayback } from '@/lib/usePlayback';
import { useMediaQuery } from '@/lib/useMediaQuery';
import type {
  AccessibilityInfo,
  AlgorithmType,
  ComparisonResponse,
  FloydWarshallTrace,
  Edge,
  Node,
  PathResponse,
  RoutePreferences,
} from '@/types';

const DEFAULT_PREFERENCES: RoutePreferences = {
  wheelchair_only: false,
  avoid_stairs: false,
  max_stairs: 999,
  departure_time: '',
};

function preferencesActive(p: RoutePreferences) {
  return p.wheelchair_only || p.avoid_stairs || Boolean(p.departure_time);
}

export default function Home() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [accessibilityData, setAccessibilityData] = useState<Record<string, AccessibilityInfo>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  const [selectedEnd, setSelectedEnd] = useState<string | null>(null);
  const [selectedAlgorithm, setSelectedAlgorithm] = useState<AlgorithmChoice>('compare');
  const [preferences, setPreferences] = useState<RoutePreferences>(DEFAULT_PREFERENCES);

  const [result, setResult] = useState<PathResponse | null>(null);
  const [comparison, setComparison] = useState<ComparisonResponse | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  const [requestId, setRequestId] = useState(0);
  const [resultMode, setResultMode] = useState<AlgorithmChoice>('compare');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [sheetSnap, setSheetSnap] = useState(0);
  const [sheetHeight, setSheetHeight] = useState(0); // collapsed sheet height on mobile
  const [traceId, setTraceId] = useState<AlgorithmType>('dijkstra');
  const [statePanelOpen, setStatePanelOpen] = useState(false);
  const [fwTraces, setFwTraces] = useState<Record<string, FloydWarshallTrace>>({});
  const [fwTraceError, setFwTraceError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [graph, access] = await Promise.all([
          api.getGraph(),
          api.getAccessibility().catch(() => ({ buildings: [] as AccessibilityInfo[] })),
        ]);
        setNodes(graph.nodes);
        setEdges(graph.edges);
        setAccessibilityData(Object.fromEntries(access.buildings.map((b) => [b.building_id, b])));
        setLoadError(null);
      } catch (err) {
        console.error('Failed to load graph:', err);
        setLoadError('The routing server could not be reached.');
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const clearResults = useCallback(() => {
    setResult(null);
    setComparison(null);
    setRouteError(null);
  }, []);

  const handleNodeClick = useCallback(
    (nodeId: string) => {
      if (nodeId === selectedStart) setSelectedStart(null);
      else if (nodeId === selectedEnd) setSelectedEnd(null);
      else if (!selectedStart) setSelectedStart(nodeId);
      else setSelectedEnd(nodeId);
    },
    [selectedStart, selectedEnd],
  );

  const handleFindPath = useCallback(async () => {
    if (!selectedStart || !selectedEnd) return;
    clearResults();
    setIsCalculating(true);
    const prefs = preferencesActive(preferences) ? preferences : undefined;

    try {
      if (selectedAlgorithm === 'compare' || selectedAlgorithm === 'race') {
        setComparison(await api.compareAlgorithms(selectedStart, selectedEnd, prefs));
        setTraceId('dijkstra');
      } else {
        setResult(await api.findPath(selectedStart, selectedEnd, selectedAlgorithm, prefs));
        setTraceId(selectedAlgorithm);
      }
      setResultMode(selectedAlgorithm);
      setSheetSnap(0); // on mobile, collapse the sheet so the route is visible
      setRequestId((r) => r + 1);
    } catch (err) {
      console.error('Failed to find path:', err);
      setRouteError('The route request failed. Check that the server is running, then try again.');
    } finally {
      setIsCalculating(false);
    }
  }, [selectedStart, selectedEnd, selectedAlgorithm, preferences, clearResults]);

  const handleReset = useCallback(() => {
    setSelectedStart(null);
    setSelectedEnd(null);
    clearResults();
  }, [clearResults]);

  const racing = resultMode === 'race' && comparison !== null && comparison.dijkstra.success;
  const shown = comparison ? comparison[traceId] : result;
  const steps = useMemo(() => (shown?.success ? shown.steps : []), [shown]);
  const playback = usePlayback(racing ? 0 : steps.length, `${requestId}:${traceId}`);
  const currentStep = steps[playback.index] ?? null;
  const atEnd = steps.length > 0 && playback.index === steps.length - 1;
  const path = shown?.success && atEnd ? shown.path : [];

  // The heatmap needs the full matrix trace; fetch it once per preference set.
  const prefsKey = JSON.stringify(preferencesActive(preferences) ? preferences : null);
  const needsFwTrace = statePanelOpen && traceId === 'floydWarshall' && steps.length > 0;
  useEffect(() => {
    if (!needsFwTrace || fwTraces[prefsKey]) return;
    setFwTraceError(null);
    api
      .getFloydWarshallMatrix(preferencesActive(preferences) ? preferences : undefined)
      .then((t) => setFwTraces((all) => ({ ...all, [prefsKey]: t })))
      .catch(() => setFwTraceError('Could not load the distance matrix.'));
  }, [needsFwTrace, prefsKey, preferences, fwTraces]);

  const controls = (
    <div className="p-4 space-y-5">
      <BuildingSelector
        nodes={nodes}
        selectedStart={selectedStart}
        selectedEnd={selectedEnd}
        onStartSelect={setSelectedStart}
        onEndSelect={setSelectedEnd}
        onSwap={() => {
          setSelectedStart(selectedEnd);
          setSelectedEnd(selectedStart);
        }}
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleFindPath}
          disabled={!selectedStart || !selectedEnd || isCalculating}
          className="flex-1 h-10 rounded-lg bg-ink text-surface font-medium disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isCalculating ? 'Finding route…' : 'Find route'}
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="h-10 px-4 rounded-lg border border-line text-ink hover:bg-paper"
        >
          Reset
        </button>
      </div>
      {routeError && (
        <p role="alert" className="text-sm text-route">
          {routeError}
        </p>
      )}
      <AlgorithmSelector selectedAlgorithm={selectedAlgorithm} onSelect={setSelectedAlgorithm} />
      <PreferencesPanel preferences={preferences} onChange={setPreferences} />
      <div className="border-t border-line pt-4 empty:hidden">
        <ResultsPanel
          result={result}
          comparison={comparison}
          accessibilityData={accessibilityData}
          preferences={preferences}
        />
      </div>
    </div>
  );

  const mapArea = isLoading ? (
    <div className="absolute inset-0 grid place-items-center">
      <div className="spinner" aria-label="Loading campus data" />
    </div>
  ) : loadError ? (
    <div className="absolute inset-0 grid place-items-center p-6 text-center">
      <div className="max-w-sm">
        <p className="font-medium">{loadError}</p>
        <p className="text-sm text-muted mt-1">
          Start it with <code className="px-1 rounded bg-paper border border-line">make backend</code>, then reload.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 h-9 px-4 rounded-lg bg-ink text-surface text-sm font-medium"
        >
          Reload
        </button>
      </div>
    </div>
  ) : racing && comparison ? (
    <RaceView
      comparison={comparison}
      raceKey={String(requestId)}
      nodes={nodes}
      edges={edges}
      selectedStart={selectedStart}
      selectedEnd={selectedEnd}
      onNodeClick={handleNodeClick}
    />
  ) : (
    <CampusMap
      nodes={nodes}
      edges={edges}
      path={path}
      stepState={stepState(currentStep)}
      selectedStart={selectedStart}
      selectedEnd={selectedEnd}
      onNodeClick={handleNodeClick}
    />
  );

  const dock = !racing && steps.length > 0 && (
    <div className="absolute inset-x-2 md:inset-x-3 bottom-[calc(var(--sheet-h,0px)+12px)] md:bottom-6 z-[500] flex justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-3xl">
        <PlayerDock
          steps={steps}
          playback={playback}
          algorithmName={shown?.algorithm ?? ''}
          traceOptions={
            comparison
              ? [
                  { id: 'dijkstra', label: 'Dijkstra' },
                  { id: 'floydWarshall', label: 'Floyd-Warshall' },
                ]
              : undefined
          }
          traceId={traceId}
          onTraceChange={(id) => setTraceId(id as AlgorithmType)}
          statePanelOpen={statePanelOpen}
          onToggleStatePanel={() => setStatePanelOpen((o) => !o)}
        />
      </div>
    </div>
  );

  const statePanel = !racing && statePanelOpen && steps.length > 0 && (
    <StatePanel
      algorithm={traceId}
      step={currentStep}
      nodes={nodes}
      trace={fwTraces[prefsKey] ?? null}
      traceError={fwTraceError}
      startId={selectedStart}
      onClose={() => setStatePanelOpen(false)}
    />
  );

  return (
    <div className="h-dvh flex flex-col">
      <TopBar />

      {isDesktop === false ? (
        <main
          className="relative flex-1 min-h-0 overflow-hidden"
          style={{ '--sheet-h': '16px' } as React.CSSProperties}
        >
          <div className="absolute inset-x-0 top-0 isolate" style={{ bottom: Math.max(0, sheetHeight - 16) }}>
            {mapArea}
            {dock}
          </div>
          <BottomSheet snap={sheetSnap} onSnapChange={setSheetSnap} onHeightChange={setSheetHeight} label="Route controls">
            {controls}
          </BottomSheet>
          {statePanel && <div className="absolute inset-0 z-[700]">{statePanel}</div>}
        </main>
      ) : (
        <div className="flex-1 min-h-0 flex">
          <aside className="w-[360px] shrink-0 border-r border-line bg-surface overflow-y-auto scrollbar-thin">
            {controls}
          </aside>
          <main className="relative flex-1 flex min-w-0">
            <div className="relative flex-1 min-w-0">
              {isDesktop && mapArea}
              {isDesktop && dock}
            </div>
            {statePanel}
          </main>
        </div>
      )}
    </div>
  );
}
