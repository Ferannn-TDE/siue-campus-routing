'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { computeSnaps, nearestSnap } from '@/lib/sheet';

interface BottomSheetProps {
  snap: number;
  onSnapChange: (snap: number) => void;
  /** Reports the collapsed (peek) height so the map can stop just above it. */
  onHeightChange?: (px: number) => void;
  label: string;
  children: React.ReactNode;
}

const SNAP_NAMES = ['collapsed', 'half open', 'fully open'];

/** Draggable bottom sheet with peek / half / full snap points (mobile only). */
export default function BottomSheet({ snap, onSnapChange, onHeightChange, label, children }: BottomSheetProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [containerH, setContainerH] = useState(0);
  const [dragH, setDragH] = useState<number | null>(null);
  const drag = useRef<{ startY: number; startH: number; lastY: number; lastT: number; v: number } | null>(null);

  useLayoutEffect(() => {
    const parent = rootRef.current?.parentElement;
    if (!parent) return;
    const update = () => setContainerH(parent.clientHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  const snaps = useMemo(() => computeSnaps(containerH || 600), [containerH]);
  const height = dragH ?? snaps[snap];

  useEffect(() => {
    onHeightChange?.(snaps[0]);
  }, [snaps, onHeightChange]);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { startY: e.clientY, startH: height, lastY: e.clientY, lastT: e.timeStamp, v: 0 };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = (d.lastY - e.clientY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    const next = d.startH + (d.startY - e.clientY);
    setDragH(Math.max(snaps[0] - 40, Math.min(snaps[2], next)));
  };

  const endDrag = useCallback(() => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (dragH === null || Math.abs(dragH - d.startH) < 4) {
      // A tap on the handle cycles between collapsed and half open.
      setDragH(null);
      onSnapChange(snap === 0 ? 1 : 0);
      return;
    }
    onSnapChange(nearestSnap(dragH, d.v, snaps));
    setDragH(null);
  }, [dragH, snap, snaps, onSnapChange]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      onSnapChange(Math.min(2, snap + 1));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onSnapChange(Math.max(0, snap - 1));
    }
  };

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label={label}
      className="absolute inset-x-0 bottom-0 z-[600] flex flex-col rounded-t-2xl border-t border-line bg-surface shadow-[0_-4px_20px_rgb(0_0_0/0.12)]"
      style={{
        height,
        transition: dragH === null ? 'height 0.25s ease-out' : 'none',
      }}
      onFocus={(e) => {
        if ((e.target as HTMLElement).tagName === 'INPUT' && (e.target as HTMLInputElement).type === 'text') {
          onSnapChange(2);
        }
      }}
    >
      <button
        type="button"
        aria-label={`${label}: ${SNAP_NAMES[snap]}. Drag, tap, or use the up and down arrow keys to resize.`}
        aria-expanded={snap > 0}
        className="shrink-0 h-7 w-full grid place-items-center touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
      >
        <span aria-hidden className="block w-10 h-1.5 rounded-full bg-line" />
      </button>
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin">{children}</div>
    </div>
  );
}
