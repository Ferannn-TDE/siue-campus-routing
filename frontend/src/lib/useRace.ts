'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface Race {
  ops: number; // relaxation checks elapsed on the shared clock
  seconds: number; // wall-clock seconds of playback watched
  playing: boolean;
  rate: number; // checks per second, same for both algorithms
  finished: boolean;
  setRate: (r: number) => void;
  toggle: () => void;
  restart: () => void;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Shared clock for race mode. Both algorithms advance at the same number of
 * relaxation checks per second, so the one doing more work takes longer.
 */
export function useRace(maxOps: number, raceKey: string, startRate?: number): Race {
  const [ops, setOps] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(500);
  const rateRef = useRef(rate);
  rateRef.current = rate;
  // A race can ask for its own starting speed (the intro does); otherwise the
  // visitor's last choice carries over to the next race.
  const startRateRef = useRef(startRate);
  startRateRef.current = startRate;

  useEffect(() => {
    if (startRateRef.current) setRate(startRateRef.current);
    if (prefersReducedMotion()) {
      setOps(maxOps);
      setSeconds(0);
      setPlaying(false);
    } else {
      setOps(0);
      setSeconds(0);
      setPlaying(maxOps > 0);
    }
  }, [maxOps, raceKey]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setSeconds((s) => s + dt);
      setOps((o) => {
        const next = o + dt * rateRef.current;
        if (next >= maxOps) {
          setPlaying(false);
          return maxOps;
        }
        return next;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, maxOps]);

  const finished = ops >= maxOps;

  const toggle = useCallback(() => {
    if (finished) {
      setOps(0);
      setSeconds(0);
      setPlaying(true);
    } else {
      setPlaying((p) => !p);
    }
  }, [finished]);

  const restart = useCallback(() => {
    setOps(0);
    setSeconds(0);
    setPlaying(true);
  }, []);

  return { ops, seconds, playing, rate, finished, setRate, toggle, restart };
}
