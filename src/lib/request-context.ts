// Correlation IDs. Every request gets one short ID: proxy.ts sets it on pages and Server Actions, and
// route handlers use the platform's or make one. All log lines written while the request is handled
// carry it ("rid"), it is returned as X-Request-Id, and an unexpected error shows the user a reference
// that finds the matching log line. The ID is random and says nothing about the person.
import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { setLogContext } from "./logger.ts";

export const REQUEST_ID_HEADER = "x-request-id";
const als = new AsyncLocalStorage<{ rid: string }>();
setLogContext(() => als.getStore() ?? {});

export const newRequestId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 20);
const valid = (v: string | null | undefined) => (v && /^[A-Za-z0-9:._-]{8,64}$/.test(v) ? v : null);

/** The caller's or platform's ID when it is well formed (it only ever labels log lines), else a new one. */
export const requestIdFrom = (h: Headers) => valid(h.get(REQUEST_ID_HEADER)) ?? valid(h.get("x-vercel-id")) ?? newRequestId();
export const withRequestId = <T>(rid: string, fn: () => T) => als.run({ rid }, fn);
export const currentRequestId = () => als.getStore()?.rid;
