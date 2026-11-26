'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, X } from 'lucide-react';
import type { Node } from '@/types';
import { searchBuildings, splitMatch } from '@/lib/search';

interface BuildingSelectorProps {
  nodes: Node[];
  selectedStart: string | null;
  selectedEnd: string | null;
  onStartSelect: (id: string | null) => void;
  onEndSelect: (id: string | null) => void;
  onSwap: () => void;
}

const GROUP_LABELS: Record<string, string> = {
  academic: 'Academic and student services',
  residential: 'Residence halls',
  recreation: 'Recreation',
  research: 'Research park',
  other: 'Landmarks and facilities',
  parking: 'Parking',
};
const GROUP_ORDER = ['academic', 'residential', 'recreation', 'research', 'other', 'parking'];

export default function BuildingSelector({
  nodes,
  selectedStart,
  selectedEnd,
  onStartSelect,
  onEndSelect,
  onSwap,
}: BuildingSelectorProps) {
  return (
    <div className="space-y-2">
      <h2 className="font-medium text-sm">Route</h2>
      <BuildingCombobox
        label="From"
        marker="rounded-full bg-ink"
        nodes={nodes}
        value={selectedStart}
        exclude={selectedEnd}
        onChange={onStartSelect}
      />
      <div className="flex justify-end -my-2">
        <button
          type="button"
          onClick={onSwap}
          disabled={!selectedStart && !selectedEnd}
          aria-label="Swap start and end"
          title="Swap start and end"
          className="p-1.5 rounded-full text-muted hover:text-ink hover:bg-paper disabled:opacity-40"
        >
          <ArrowUpDown size={16} />
        </button>
      </div>
      <BuildingCombobox
        label="To"
        marker="rounded-sm bg-route"
        nodes={nodes}
        value={selectedEnd}
        exclude={selectedStart}
        onChange={onEndSelect}
      />
    </div>
  );
}

interface Option {
  node: Node;
  group?: string;
}

/** Accessible combobox (ARIA 1.2 pattern) for picking one building. */
function BuildingCombobox({
  label,
  marker,
  nodes,
  value,
  exclude,
  onChange,
}: {
  label: string;
  marker: string;
  nodes: Node[];
  value: string | null;
  exclude: string | null;
  onChange: (id: string | null) => void;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState<string | null>(null); // null = not editing
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const selected = nodes.find((n) => n.id === value);

  const options: Option[] = useMemo(() => {
    const pool = nodes.filter((n) => n.id !== exclude);
    if (query && query.trim()) return searchBuildings(pool, query).map((node) => ({ node }));
    return GROUP_ORDER.flatMap((g) =>
      pool
        .filter((n) => n.type === g)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((node, i) => ({ node, group: i === 0 ? GROUP_LABELS[g] : undefined })),
    );
  }, [nodes, exclude, query]);

  const choose = (node: Node) => {
    onChange(node.id);
    setQuery(null);
    setOpen(false);
  };

  const startSearch = (text: string) => {
    setQuery(text);
    setOpen(true);
    setActive(0);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Showing a chosen building: the first keystroke starts a new search
    // instead of editing the building's name.
    if (query === null && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.key.length === 1) {
        e.preventDefault();
        startSearch(e.key);
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        startSearch('');
        return;
      }
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(options.length - 1, open ? a + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter' && open && options[active]) {
      e.preventDefault();
      choose(options[active].node);
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
      setQuery(null);
    }
  };

  const activeId = open && options[active] ? `${id}-opt-${options[active].node.id}` : undefined;

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className="block text-xs text-muted mb-1">
        {label}
      </label>
      <div className="relative">
        <span aria-hidden className={`absolute left-3 top-1/2 -translate-y-1/2 w-2.5 h-2.5 ${marker}`} />
        <input
          ref={inputRef}
          id={`${id}-input`}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          spellCheck={false}
          placeholder={selected?.name ?? 'Search buildings...'}
          value={query ?? selected?.name ?? ''}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => startSearch('')}
          onMouseDown={() => {
            if (query === null && document.activeElement === inputRef.current) startSearch('');
          }}
          onBlur={() => {
            setOpen(false);
            setQuery(null);
          }}
          onKeyDown={onKeyDown}
          className="w-full h-10 pl-8 pr-8 rounded-lg border border-line bg-surface text-sm placeholder:text-muted focus:placeholder:text-ink focus:outline-none focus:ring-2 focus:ring-[var(--focus)] focus:border-transparent"
        />
        {/* Kept mounted while searching so Tab from the input has somewhere to land. */}
        {selected && (
          <button
            type="button"
            onClick={() => {
              onChange(null);
              inputRef.current?.focus();
            }}
            aria-label={`Clear ${label.toLowerCase()}`}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={`${label} building`}
          className="absolute z-30 mt-1 w-full max-h-64 overflow-y-auto scrollbar-thin rounded-lg border border-line bg-surface shadow-lg py-1"
        >
          {options.length === 0 && (
            <li className="px-3 py-2 text-sm text-muted" role="presentation">
              No building matches “{query}”. Try a building code such as MUC or EB.
            </li>
          )}
          {options.map((o, i) => {
            const [before, match, after] = splitMatch(o.node.name, query ?? '');
            return (
              <React.Fragment key={o.node.id}>
                {o.group && (
                  <li role="presentation" className="px-3 pt-2 pb-1 text-xs text-muted">
                    {o.group}
                  </li>
                )}
                <li
                  id={`${id}-opt-${o.node.id}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(o.node)}
                  onMouseEnter={() => setActive(i)}
                  className={`px-3 py-1.5 text-sm flex justify-between gap-2 cursor-pointer ${
                    i === active ? 'bg-paper' : ''
                  }`}
                >
                  <span className="truncate">
                    {before}
                    {match && <mark className="bg-transparent text-ink font-semibold">{match}</mark>}
                    {after}
                  </span>
                  <span className="text-xs text-muted shrink-0">{o.node.shortName}</span>
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      )}
    </div>
  );
}
