import { describe, expect, it, vi } from 'vitest';
import { retryUntil } from './retry';

function clock() {
  let t = 0;
  return { now: () => t, sleep: async (ms: number) => void (t += ms) };
}

describe('retryUntil', () => {
  it('returns the first success', async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error('asleep')).mockResolvedValueOnce('ok');
    const onRetry = vi.fn();
    await expect(retryUntil(fn, { timeoutMs: 10_000, intervalMs: 1000, onRetry, ...clock() })).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenCalledWith(1, expect.any(Error));
  });

  it('gives up with the last error once the timeout would pass', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('down'));
    await expect(retryUntil(fn, { timeoutMs: 3500, intervalMs: 1000, ...clock() })).rejects.toThrow('down');
    expect(fn).toHaveBeenCalledTimes(4); // t = 0, 1000, 2000, 3000
  });
});
