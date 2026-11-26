import { describe, expect, it } from 'vitest';
import { computeSnaps, nearestSnap } from './sheet';

describe('computeSnaps', () => {
  it('gives increasing peek, half and full heights', () => {
    const [peek, half, full] = computeSnaps(756);
    expect(peek).toBe(220);
    expect(half).toBeGreaterThan(peek);
    expect(full).toBe(748);
  });

  it('keeps the peek small on short screens', () => {
    expect(computeSnaps(400)[0]).toBe(160);
  });
});

describe('nearestSnap', () => {
  const snaps = [200, 400, 700];
  it('settles on the nearest snap after a slow drag', () => {
    expect(nearestSnap(260, 0, snaps)).toBe(0);
    expect(nearestSnap(320, 0.1, snaps)).toBe(1);
    expect(nearestSnap(650, -0.2, snaps)).toBe(2);
  });

  it('moves one snap in the direction of a flick', () => {
    expect(nearestSnap(210, 1.2, snaps)).toBe(1);
    expect(nearestSnap(390, -1.2, snaps)).toBe(0);
    expect(nearestSnap(700, 2, snaps)).toBe(2);
    expect(nearestSnap(200, -2, snaps)).toBe(0);
  });
});
