// Metrics abstraction: counters and timings with a few low-cardinality tags. The default sink writes
// one structured log line per measurement when METRICS=log (a log drain can aggregate them) and does
// nothing otherwise. Connecting a metrics provider means one new sink here; none is connected.
// Never put IDs, emails, link names or text in a tag.
import { logInfo } from "./logger.ts";

export type Metric = { name: string; type: "count" | "timing"; value: number; tags: Record<string, string> };
export type MetricSink = (m: Metric) => void;

const logSink: MetricSink = (m) => { if (process.env.METRICS === "log") logInfo("metric", { name: m.name, type: m.type, value: m.value, ...m.tags }); };
let sink: MetricSink = logSink;
export function setMetricSink(s: MetricSink | null) { sink = s ?? logSink; }

function emit(m: Metric) { try { sink(m); } catch { /* measuring must never break the work */ } }
export const count = (name: string, tags: Record<string, string> = {}, value = 1) => emit({ name, type: "count", value, tags });
export const timing = (name: string, ms: number, tags: Record<string, string> = {}) => emit({ name, type: "timing", value: Math.round(ms), tags });

/** Times an operation and records whether it succeeded. */
export async function timed<T>(name: string, tags: Record<string, string>, fn: () => Promise<T>): Promise<T> {
  const t0 = performance.now();
  try { const r = await fn(); timing(name, performance.now() - t0, { ...tags, outcome: "ok" }); return r; }
  catch (e) { timing(name, performance.now() - t0, { ...tags, outcome: "error" }); throw e; }
}
