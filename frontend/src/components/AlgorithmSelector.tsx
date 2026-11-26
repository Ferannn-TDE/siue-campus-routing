'use client';

import React from 'react';
import type { AlgorithmType } from '@/types';

export type AlgorithmChoice = AlgorithmType | 'compare' | 'race';

interface AlgorithmSelectorProps {
  selectedAlgorithm: AlgorithmChoice;
  onSelect: (algorithm: AlgorithmChoice) => void;
}

const OPTIONS: { id: AlgorithmChoice; label: string; hint: string }[] = [
  { id: 'dijkstra', label: 'Dijkstra', hint: 'Greedy. Answers one route per run, O((V+E) log V).' },
  { id: 'floydWarshall', label: 'Floyd-Warshall', hint: 'Dynamic programming. Computes every route at once, O(V³).' },
  { id: 'compare', label: 'Compare', hint: 'Runs both on the same route and compares their work.' },
  { id: 'race', label: 'Race', hint: 'Animates both side by side at the same speed per relaxation check.' },
];

export default function AlgorithmSelector({ selectedAlgorithm, onSelect }: AlgorithmSelectorProps) {
  const selected = OPTIONS.find((o) => o.id === selectedAlgorithm) ?? OPTIONS[0];

  return (
    <fieldset>
      <legend className="text-sm font-medium mb-2">Algorithm</legend>
      <div role="radiogroup" aria-label="Algorithm" className="grid grid-cols-[auto_1fr_auto_auto] rounded-lg bg-paper p-1 border border-line">
        {OPTIONS.map((option) => {
          const active = option.id === selectedAlgorithm;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onSelect(option.id)}
              className={`px-1.5 py-1.5 text-[13px] whitespace-nowrap rounded-md transition-colors ${
                active ? 'bg-surface text-ink shadow-sm font-medium' : 'text-muted hover:text-ink'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-muted">{selected.hint}</p>
    </fieldset>
  );
}
