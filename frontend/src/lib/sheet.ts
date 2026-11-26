/** Bottom-sheet snap heights (px) for a container of the given height. */
export function computeSnaps(containerHeight: number): [number, number, number] {
  const peek = Math.min(220, Math.round(containerHeight * 0.4));
  const half = Math.round(containerHeight * 0.55);
  const full = containerHeight - 8;
  return [peek, Math.max(half, peek + 40), Math.max(full, half + 40)];
}

/**
 * Snap index to settle on after a drag ends at `height` px moving at
 * `velocity` px/ms (positive = growing). A quick flick moves one snap in its
 * direction; otherwise the nearest snap wins.
 */
export function nearestSnap(height: number, velocity: number, snaps: number[]): number {
  const FLICK = 0.5;
  if (Math.abs(velocity) > FLICK) {
    if (velocity > 0) {
      const up = snaps.findIndex((s) => s > height + 1);
      return up === -1 ? snaps.length - 1 : up;
    }
    for (let i = snaps.length - 1; i >= 0; i--) if (snaps[i] < height - 1) return i;
    return 0;
  }
  let best = 0;
  snaps.forEach((s, i) => {
    if (Math.abs(s - height) < Math.abs(snaps[best] - height)) best = i;
  });
  return best;
}
