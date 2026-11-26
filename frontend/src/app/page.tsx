'use client';

import React, { useCallback, useEffect, useState } from 'react';

import TopBar from '@/components/TopBar';
import CampusMap from '@/components/CampusMap';
import AlgorithmSelector, { type AlgorithmChoice } from '@/components/AlgorithmSelector';
import BuildingSelector from '@/components/BuildingSelector';
import ResultsPanel from '@/components/ResultsPanel';
import StepVisualizer from '@/components/StepVisualizer';
import PreferencesPanel from '@/components/PreferencesPanel';
import { api } from '@/lib/api';
import type {
  AccessibilityInfo,
  AlgorithmStep,
  ComparisonResponse,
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

  const [currentSteps, setCurrentSteps] = useState<AlgorithmStep[]>([]);
  const [currentStep, setCurrentStep] = useState<AlgorithmStep | null>(null);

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
    setCurrentSteps([]);
    setCurrentStep(null);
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
      if (selectedAlgorithm === 'compare') {
        const res = await api.compareAlgorithms(selectedStart, selectedEnd, prefs);
        setComparison(res);
        if (res.dijkstra.success) setCurrentSteps(res.dijkstra.steps);
      } else {
        const res = await api.findPath(selectedStart, selectedEnd, selectedAlgorithm, prefs);
        setResult(res);
        if (res.success) setCurrentSteps(res.steps);
      }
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

  const shown = comparison?.dijkstra ?? result;
  const path = shown?.success ? shown.path : [];

  return (
    <div className="h-dvh flex flex-col">
      <TopBar />

      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        <aside className="md:w-[360px] shrink-0 border-b md:border-b-0 md:border-r border-line bg-surface overflow-y-auto scrollbar-thin max-h-[55vh] md:max-h-none">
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
            <AlgorithmSelector selectedAlgorithm={selectedAlgorithm} onSelect={setSelectedAlgorithm} />
            <PreferencesPanel preferences={preferences} onChange={setPreferences} />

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

            <div className="border-t border-line pt-4 empty:hidden">
              <ResultsPanel
                result={result}
                comparison={comparison}
                accessibilityData={accessibilityData}
                preferences={preferences}
              />
            </div>

            {currentSteps.length > 0 && (
              <StepVisualizer
                steps={currentSteps}
                onStepChange={setCurrentStep}
                algorithmName={shown?.algorithm ?? ''}
              />
            )}
          </div>
        </aside>

        <main className="relative flex-1 min-h-[45vh]">
          {isLoading ? (
            <div className="absolute inset-0 grid place-items-center">
              <div className="spinner" aria-label="Loading campus data" />
            </div>
          ) : loadError ? (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div className="max-w-sm">
                <p className="font-medium">{loadError}</p>
                <p className="text-sm text-muted mt-1">
                  Start it with <code className="px-1 rounded bg-paper border border-line">make backend</code>, then
                  reload.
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
          ) : (
            <CampusMap
              nodes={nodes}
              edges={edges}
              path={path}
              visitedNodes={currentStep?.visited ?? []}
              currentNode={currentStep?.current ?? null}
              selectedStart={selectedStart}
              selectedEnd={selectedEnd}
              onNodeClick={handleNodeClick}
            />
          )}
        </main>
      </div>
    </div>
  );
}
