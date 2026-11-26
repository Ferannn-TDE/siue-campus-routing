export interface RetryOptions {
  /** Give up after this long (ms) since the first attempt. */
  timeoutMs: number;
  /** Wait between failed attempts (ms). */
  intervalMs: number;
  onRetry?: (attempt: number, error: unknown) => void;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

/**
 * Call `fn` until it succeeds or `timeoutMs` has passed. Used for the first
 * API calls, because free hosting tiers put the backend to sleep and the
 * first requests can fail or hang while it starts.
 */
export async function retryUntil<T>(fn: () => Promise<T>, opts: RetryOptions): Promise<T> {
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = opts.now ?? Date.now;
  const started = now();
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (now() - started + opts.intervalMs > opts.timeoutMs) throw error;
      opts.onRetry?.(attempt, error);
      await sleep(opts.intervalMs);
    }
  }
}
