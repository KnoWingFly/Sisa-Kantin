/** Default budget for one database or auth request. */
export const REQUEST_TIMEOUT_MS = 30_000;
/** Photo uploads/downloads (up to 2 MiB) get more time on slow connections. */
export const STORAGE_TIMEOUT_MS = 120_000;

/**
 * Wraps fetch so a request that hangs (slow or dropped connection) fails after
 * `timeoutMs` instead of spinning forever. The failure is a TypeError like any
 * other network error, so the app shows its "connection problem" message.
 * Storage gets a longer budget; Edge Function calls are left alone (they set
 * their own budget per call).
 */
export function fetchWithTimeout(
  timeoutMs: number = REQUEST_TIMEOUT_MS,
  baseFetch: typeof fetch = (...args) => fetch(...args),
): typeof fetch {
  return (input, init) => {
    const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const path = new URL(href, 'http://localhost').pathname;
    if (path.startsWith('/functions/v1/')) return baseFetch(input, init);
    const budget = path.startsWith('/storage/v1/')
      ? Math.max(timeoutMs, STORAGE_TIMEOUT_MS)
      : timeoutMs;

    const controller = new AbortController();
    const outer = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    const onAbort = () => controller.abort();
    if (outer?.aborted) controller.abort();
    else outer?.addEventListener('abort', onAbort);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, budget);

    return baseFetch(input, { ...init, signal: controller.signal })
      .catch((error: unknown) => {
        throw timedOut ? new TypeError('Network request timed out (fetch)') : error;
      })
      .finally(() => {
        clearTimeout(timer);
        outer?.removeEventListener('abort', onAbort);
      });
  };
}
