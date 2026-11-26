'use client';

import { useCallback, useEffect, useState } from 'react';
import { applyAction, isTypingTarget, keyToAction, type PlaybackAction } from './playback';

export interface Playback {
  index: number;
  playing: boolean;
  speed: number; // steps per second
  setIndex: (i: number) => void;
  setSpeed: (s: number) => void;
  dispatch: (action: PlaybackAction) => void;
}

/**
 * Step playback for an algorithm trace. A new trace opens on its final step
 * (the finished route); pressing play from the end restarts from step 1.
 */
export function usePlayback(total: number, traceKey: string): Playback {
  const [index, setIndexState] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);

  useEffect(() => {
    setIndexState(Math.max(0, total - 1));
    setPlaying(false);
  }, [total, traceKey]);

  const setIndex = useCallback(
    (i: number) => {
      setPlaying(false);
      setIndexState(Math.max(0, Math.min(i, total - 1)));
    },
    [total],
  );

  const dispatch = useCallback(
    (action: PlaybackAction) => {
      if (total === 0) return;
      if (action === 'toggle') {
        setPlaying((p) => {
          if (!p) setIndexState((i) => (i >= total - 1 ? 0 : i));
          return !p;
        });
        return;
      }
      setPlaying(false);
      setIndexState((i) => applyAction(action, i, total));
    },
    [total],
  );

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setIndexState((i) => {
        if (i >= total - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 1000 / speed);
    return () => clearInterval(timer);
  }, [playing, speed, total]);

  useEffect(() => {
    if (total === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      // Leave Space/arrows alone when a button, slider or the map has focus.
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if ((tag === 'button' && e.key === ' ') || (e.target as HTMLElement | null)?.closest?.('.leaflet-container')) {
        return;
      }
      const action = keyToAction(e.key);
      if (!action) return;
      e.preventDefault();
      dispatch(action);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [total, dispatch]);

  return { index, playing, speed, setIndex, setSpeed, dispatch };
}
