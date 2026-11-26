'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import TopBar from '@/components/TopBar';
import CampusMap from '@/components/map/CampusMap';
import AlgorithmSelector, { type AlgorithmChoice } from '@/components/AlgorithmSelector';
import BuildingSelector from '@/components/BuildingSelector';
import ResultsPanel from '@/components/ResultsPanel';
import PlayerDock from '@/components/PlayerDock';
import StatePanel from '@/components/StatePanel';
import RaceView from '@/components/RaceView';
import BottomSheet from '@/components/BottomSheet';
import IntroCard from '@/components/IntroCard';
import PreferencesPanel from '@/components/PreferencesPanel';
import { api } from '@/lib/api';
import { stepState } from '@/lib/steps';
import { usePlayback } from '@/lib/usePlayback';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { useTheme } from '@/lib/useTheme';
import { DEFAULT_ALGORITHM, DEFAULT_PREFERENCES, parseUrlState, serializeUrlState } from '@/lib/urlState';
import { Check, Link2 } from 'lucide-react';
import { retryUntil } from '@/lib/retry';
import { routeAnnouncement } from '@/lib/announce';
import { DEMO_FROM, DEMO_TO, markIntroSeen, readIntroSeen, shouldShowIntro } from '@/lib/intro';
import { ControlsSkeleton, MapStatus, ResultsEmpty, ResultsSkeleton } from '@/components/LoadStates';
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

function preferencesActive(p: RoutePreferences) {
  return p.wheelchair_only || p.avoid_stairs || Boolean(p.departure_time);
}

const PAGE_TITLE = (
  <h1 className="sr-only">SIUE Campus Routing: walking routes with Dijkstra and Floyd-Warshall</h1>
);

export default function Home() {
  const { theme } = useTheme();
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [accessibilityData, setAccessibilityData] = useState<Record<string, AccessibilityInfo>>({});
  const [loadState, setLoadState] = useState<'loading' | 'waking' | 'ready' | 'error'>('loading');
  const [wakeSeconds, setWakeSeconds] = useState(0);

  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  const [selectedEnd, setSelectedEnd] = useState<string | null>(null);
  const [selectedAlgorithm, setSelectedAlgorithm] = useState<AlgorithmChoice>(DEFAULT_ALGORITHM);
  const [urlReady, setUrlReady] = useState(false);
  const [autoRun, setAutoRun] = useState(false);
  const [copied, setCopied] = useState(false);
  const [preferences, setPreferences] = useState<RoutePreferences>(DEFAULT_PREFERENCES);
  const [introOpen, setIntroOpen] = useState(false);
  // One polite live region for the whole page. Cleared first so the same text
  // (the same route found twice) is still read out.
  const [announcement, setAnnouncement] = useState('');
  const announceTimer = useRef<number>();
  const announce = useCallback((text: string) => {
    window.clearTimeout(announceTimer.current); // the newest message wins
    setAnnouncement('');
    announceTimer.current = window.setTimeout(() => setAnnouncement(text), 50);
  }, []);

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

  const loadCampus = useCallback(async () => {
    setLoadState('loading');
    setWakeSeconds(0);
    const started = Date.now();
    // Free hosting sleeps when idle; if the first response is slow, say so.
    const slow = setTimeout(() => setLoadState('waking'), 2500);
    const ticker = setInterval(() => setWakeSeconds(Math.round((Date.now() - started) / 1000)), 1000);
    try {
      const graph = await retryUntil(() => api.getGraph(), {
        timeoutMs: 75_000,
        intervalMs: 3000,
        onRetry: () => setLoadState('waking'),
      });
      const access = await api.getAccessibility().catch(() => ({ buildings: [] as AccessibilityInfo[] }));
      setNodes(graph.nodes);
      setEdges(graph.edges);
      const ids = new Set(graph.nodes.map((n) => n.id));
      const isBuilding = (id: string) => ids.has(id);
      const fromUrl = parseUrlState(window.location.search, isBuilding);
      if (shouldShowIntro(fromUrl, readIntroSeen(), isBuilding)) {
        // First visit: race a fixed route so there is something to watch at once.
        markIntroSeen();
        setIntroOpen(true);
        setSelectedStart(DEMO_FROM);
        setSelectedEnd(DEMO_TO);
        setSelectedAlgorithm('race');
        setPreferences(fromUrl.preferences);
        setAutoRun(true);
      } else {
        setSelectedStart(fromUrl.from);
        setSelectedEnd(fromUrl.to);
        setSelectedAlgorithm(fromUrl.algorithm);
        setPreferences(fromUrl.preferences);
        setAutoRun(Boolean(fromUrl.from && fromUrl.to));
      }
      setUrlReady(true);
      setAccessibilityData(Object.fromEntries(access.buildings.map((b) => [b.building_id, b])));
      setLoadState('ready');
    } catch (err) {
      console.error('Failed to load graph:', err);
      setLoadState('error');
    } finally {
      clearTimeout(slow);
      clearInterval(ticker);
    }
  }, []);

  useEffect(() => {
    loadCampus();
  }, [loadCampus]);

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
      let single: PathResponse | null = null;
      let compared: ComparisonResponse | null = null;
      if (selectedAlgorithm === 'compare' || selectedAlgorithm === 'race') {
        compared = await api.compareAlgorithms(selectedStart, selectedEnd, prefs);
        setComparison(compared);
        setTraceId('dijkstra');
      } else {
        single = await api.findPath(selectedStart, selectedEnd, selectedAlgorithm, prefs);
        setResult(single);
        setTraceId(selectedAlgorithm);
      }
      setResultMode(selectedAlgorithm);
      announce(routeAnnouncement(single, compared));
      setSheetSnap(0); // on mobile, collapse the sheet so the route is visible
      setRequestId((r) => r + 1);
    } catch (err) {
      console.error('Failed to find path:', err);
      setRouteError('The route request failed. The server may be restarting.');
    } finally {
      setIsCalculating(false);
    }
  }, [selectedStart, selectedEnd, selectedAlgorithm, preferences, clearResults, announce]);

  // A shared link with both ends runs the route once the state is applied.
  useEffect(() => {
    if (!autoRun || !selectedStart || !selectedEnd) return;
    setAutoRun(false);
    handleFindPath();
  }, [autoRun, selectedStart, selectedEnd, handleFindPath]);

  // Keep the address bar shareable without adding history entries.
  useEffect(() => {
    if (!urlReady) return;
    const qs = serializeUrlState({
      from: selectedStart,
      to: selectedEnd,
      algorithm: selectedAlgorithm,
      preferences,
    });
    if (qs !== window.location.search) window.history.replaceState(null, '', `${window.location.pathname}${qs}`);
  }, [urlReady, selectedStart, selectedEnd, selectedAlgorithm, preferences]);

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      announce('Link copied to clipboard.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }, [announce]);

  const handleReset = useCallback(() => {
    setSelectedStart(null);
    setSelectedEnd(null);
    clearResults();
  }, [clearResults]);

  // The intro describes the demo route; once either end changes it no longer applies.
  useEffect(() => {
    if (introOpen && (selectedStart !== DEMO_FROM || selectedEnd !== DEMO_TO)) setIntroOpen(false);
  }, [introOpen, selectedStart, selectedEnd]);

  const pickOwnRoute = useCallback(() => {
    setIntroOpen(false);
    handleReset();
    setSelectedAlgorithm(DEFAULT_ALGORITHM);
    setResultMode(DEFAULT_ALGORITHM);
    // On phones, focusing would open the keyboard over the map; leave it to a tap.
    if (isDesktop) document.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus();
    else setSheetSnap(0);
  }, [handleReset, isDesktop]);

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

  const controls = loadState !== 'ready' ? (
    <ControlsSkeleton />
  ) : (
    <div className="p-4 space-y-5">
      {introOpen && <IntroCard onPickOwn={pickOwnRoute} onClose={() => setIntroOpen(false)} />}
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
        <button
          type="button"
          onClick={copyLink}
          disabled={!selectedStart || !selectedEnd}
          aria-label={copied ? 'Link copied' : 'Copy a link to this route'}
          title={copied ? 'Link copied' : 'Copy a link to this route'}
          className="h-10 w-10 grid place-items-center rounded-lg border border-line text-ink hover:bg-paper disabled:opacity-40"
        >
          {copied ? <Check size={16} className="text-settled" /> : <Link2 size={16} />}
        </button>
      </div>
      {routeError && (
        <div role="alert" className="rounded-lg border border-line bg-paper p-3 text-sm">
          <p>{routeError}</p>
          <button type="button" onClick={handleFindPath} className="mt-2 font-medium underline underline-offset-2">
            Try again
          </button>
        </div>
      )}
      <AlgorithmSelector selectedAlgorithm={selectedAlgorithm} onSelect={setSelectedAlgorithm} />
      <PreferencesPanel preferences={preferences} onChange={setPreferences} />
      {isCalculating && <ResultsSkeleton />}
      {!isCalculating && !result && !comparison && !routeError && (
        <ResultsEmpty ready={Boolean(selectedStart && selectedEnd)} />
      )}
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

  const mapArea = loadState !== 'ready' ? (
    <MapStatus state={loadState} seconds={wakeSeconds} onRetry={loadCampus} />
  ) : racing && comparison ? (
    <RaceView
      comparison={comparison}
      raceKey={String(requestId)}
      nodes={nodes}
      edges={edges}
      selectedStart={selectedStart}
      selectedEnd={selectedEnd}
      onNodeClick={handleNodeClick}
      theme={theme}
      autoSpeed={introOpen}
      // With reduced motion the race ends at once, so the finish message
      // repeats the route rather than relying on the earlier one being read.
      onFinish={(summary) => announce(`${routeAnnouncement(null, comparison)} ${summary}`)}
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
      theme={theme}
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
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>

      {isDesktop === false ? (
        <main
          className="relative flex-1 min-h-0 overflow-hidden"
          style={{ '--sheet-h': '16px' } as React.CSSProperties}
        >
          {PAGE_TITLE}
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
            {PAGE_TITLE}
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
