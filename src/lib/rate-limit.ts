// In-memory fixed-window limiter for anonymous endpoints (abuse reports). Per instance only: on a
// serverless platform this is best-effort. A shared store is a launch item (see IMPLEMENTATION.md).
const buckets = new Map<string, { n: number; reset: number }>();

export function hit(key: string, max: number, windowMs: number, now = Date.now()) {
  const b = buckets.get(key);
  if (!b || b.reset <= now) { buckets.set(key, { n: 1, reset: now + windowMs }); return true; }
  if (b.n >= max) return false;
  b.n++;
  if (buckets.size > 10_000) for (const [k, v] of buckets) if (v.reset <= now) buckets.delete(k);
  return true;
}
